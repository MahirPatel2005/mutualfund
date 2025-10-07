import { NAVCache, SchemeMetadata } from '@/models/Portfolio';
import { connectToDatabase } from '@/lib/mongodb';

// Configuration
const NAV_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
const PROVIDER_URL = 'https://api.mfapi.in/mf';

/**
 * Fetches scheme metadata from the database or external API if not found/expired
 * @param {string} code - The scheme code
 * @returns {Promise<Object>} Scheme metadata
 */
export async function getSchemeMetadata(code) {
  await connectToDatabase();
  
  // Try to get from cache first
  const cached = await SchemeMetadata.findOne({ code });
  if (cached && (Date.now() - new Date(cached.updatedAt).getTime() < NAV_CACHE_TTL)) {
    return cached;
  }

  try {
    // Fetch from external API
    const response = await fetch(`${PROVIDER_URL}/${code}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch scheme data: ${response.statusText}`);
    }
    
    const data = await response.json();
    if (!data || !data.meta) {
      throw new Error('Invalid scheme data received');
    }

    // Prepare metadata
    const metadata = {
      code,
      schemeName: data.meta.scheme_name || null,
      fundHouse: data.meta.fund_house || null,
      category: data.meta.scheme_category || null,
      lastUpdated: new Date()
    };

    // Update cache
    await SchemeMetadata.findOneAndUpdate(
      { code },
      { $set: metadata },
      { upsert: true, new: true }
    );

    return metadata;
  } catch (error) {
    console.error(`Error fetching scheme metadata for ${code}:`, error);
    // Return cached data even if expired if available
    return cached || null;
  }
}

/**
 * Gets the latest NAV for a scheme
 * @param {string} code - The scheme code
 * @returns {Promise<Object>} NAV data
 */
export async function getLatestNAV(code) {
  await connectToDatabase();
  
  // Try to get from cache first
  const cached = await NAVCache.findOne({ code })
    .sort({ date: -1 })
    .limit(1);
    
  if (cached && (Date.now() - new Date(cached.lastFetched).getTime() < NAV_CACHE_TTL)) {
    return {
      nav: cached.nav,
      date: cached.date,
      fromCache: true
    };
  }

  try {
    // Fetch from external API
    const response = await fetch(`${PROVIDER_URL}/${code}/latest`);
    if (!response.ok) {
      throw new Error(`Failed to fetch NAV: ${response.statusText}`);
    }
    
    const data = await response.json();
    if (!data || !data.data || !data.data[0]) {
      throw new Error('No NAV data received');
    }

    const navData = data.data[0];
    const navDate = new Date(navData.date);
    const navValue = parseFloat(navData.nav);

    if (isNaN(navValue)) {
      throw new Error('Invalid NAV value received');
    }

    // Update cache
    await NAVCache.findOneAndUpdate(
      { code, date: navDate },
      { 
        $set: { 
          nav: navValue,
          lastFetched: new Date()
        },
        $setOnInsert: {
          date: navDate
        }
      },
      { upsert: true }
    );

    return {
      nav: navValue,
      date: navDate,
      fromCache: false
    };
  } catch (error) {
    console.error(`Error fetching NAV for ${code}:`, error);
    // Return cached data even if expired if available
    if (cached) {
      return {
        nav: cached.nav,
        date: cached.date,
        fromCache: true,
        stale: true
      };
    }
    throw error;
  }
}

/**
 * Gets historical NAVs for a scheme
 * @param {string} code - The scheme code
 * @param {Date} [fromDate] - Optional start date
 * @param {Date} [toDate] - Optional end date
 * @returns {Promise<Array>} Array of NAV data
 */
export async function getHistoricalNAV(code, fromDate, toDate = new Date()) {
  await connectToDatabase();
  
  // Build query
  const query = { code };
  
  if (fromDate) {
    query.date = { $gte: fromDate, $lte: toDate };
  }
  
  // Get from cache
  const cachedNAVs = await NAVCache.find(query)
    .sort({ date: -1 });
    
  // Check if we need to fetch more data
  const oldestCached = cachedNAVs.length > 0 
    ? new Date(cachedNAVs[cachedNAVs.length - 1].date)
    : null;
    
  const needsRefresh = !oldestCached || 
    (fromDate && oldestCached > fromDate) || 
    (Date.now() - new Date(cachedNAVs[0]?.lastFetched || 0).getTime() > NAV_CACHE_TTL);
    
  if (!needsRefresh) {
    return cachedNAVs.map(item => ({
      nav: item.nav,
      date: item.date,
      fromCache: true
    }));
  }
  
  try {
    // Fetch from external API
    const response = await fetch(`${PROVIDER_URL}/${code}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch historical NAVs: ${response.statusText}`);
    }
    
    const data = await response.json();
    if (!data || !data.data || !Array.isArray(data.data)) {
      throw new Error('Invalid historical NAV data received');
    }
    
    // Process and cache the data
    const navsToCache = [];
    const result = [];
    
    for (const item of data.data) {
      const navDate = new Date(item.date);
      const navValue = parseFloat(item.nav);
      
      if (isNaN(navValue) || isNaN(navDate.getTime())) continue;
      
      // Apply date filters
      if (fromDate && navDate < fromDate) continue;
      if (navDate > toDate) continue;
      
      // Add to result
      result.push({
        nav: navValue,
        date: navDate,
        fromCache: false
      });
      
      // Prepare for caching
      navsToCache.push({
        updateOne: {
          filter: { code, date: navDate },
          update: { 
            $set: { 
              nav: navValue,
              lastFetched: new Date()
            },
            $setOnInsert: {
              code,
              date: navDate
            }
          },
          upsert: true
        }
      });
    }
    
    // Update cache in bulk if we have new data
    if (navsToCache.length > 0) {
      await NAVCache.bulkWrite(navsToCache, { ordered: false });
    }
    
    // Sort by date descending
    result.sort((a, b) => b.date - a.date);
    
    return result;
  } catch (error) {
    console.error(`Error fetching historical NAVs for ${code}:`, error);
    
    // Return cached data if available
    if (cachedNAVs.length > 0) {
      return cachedNAVs.map(item => ({
        nav: item.nav,
        date: item.date,
        fromCache: true,
        stale: true
      }));
    }
    
    throw error;
  }
}

/**
 * Enriches portfolio holdings with latest data
 * @param {Object} portfolio - The portfolio document
 * @returns {Promise<Object>} Enriched portfolio
 */
export async function enrichPortfolio(portfolio) {
  if (!portfolio || !Array.isArray(portfolio.holdings)) {
    return portfolio;
  }
  
  const updatedHoldings = [];
  let navStale = false;
  
  for (const holding of portfolio.holdings) {
    try {
      // Get scheme metadata
      const metadata = await getSchemeMetadata(holding.code);
      
      // Get latest NAV
      const navData = await getLatestNAV(holding.code);
      
      // Check if NAV is stale
      if (navData.stale || !navData.fromCache) {
        navStale = true;
      }
      
      // Create enriched holding
      updatedHoldings.push({
        ...holding.toObject ? holding.toObject() : holding,
        schemeName: metadata?.schemeName || holding.schemeName,
        fundHouse: metadata?.fundHouse || holding.fundHouse,
        category: metadata?.category || holding.category,
        currentNAV: navData.nav,
        lastNAVDate: navData.date,
        // These will be calculated by the pre-save hook
        investedValue: holding.units * holding.avgCost,
        currentValue: holding.units * navData.nav
      });
    } catch (error) {
      console.error(`Error enriching holding ${holding.code}:`, error);
      // Keep the original holding if enrichment fails
      updatedHoldings.push(holding);
      navStale = true;
    }
  }
  
  // Create a new portfolio object with enriched holdings
  const enrichedPortfolio = {
    ...portfolio.toObject ? portfolio.toObject() : portfolio,
    holdings: updatedHoldings,
    navStale,
    lastUpdatedNAV: new Date()
  };
  
  return enrichedPortfolio;
}

/**
 * Enriches and saves a portfolio
 * @param {string} portfolioId - The portfolio ID
 * @returns {Promise<Object>} The saved portfolio
 */
export async function enrichAndSavePortfolio(portfolioId) {
  await connectToDatabase();
  
  const portfolio = await Portfolio.findById(portfolioId);
  if (!portfolio) {
    throw new Error('Portfolio not found');
  }
  
  const enriched = await enrichPortfolio(portfolio);
  return await enriched.save();
}

export default {
  getSchemeMetadata,
  getLatestNAV,
  getHistoricalNAV,
  enrichPortfolio,
  enrichAndSavePortfolio
};
