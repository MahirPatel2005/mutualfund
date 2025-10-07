import { NextResponse } from 'next/server';
import fetch from 'node-fetch';

// Constants
const MIN_DATA_POINTS = 6; // Minimum data points required for meaningful analysis
const MAX_DAYS_BACK = 5 * 365; // 5 years of daily data
const API_BASE_URL = 'https://api.mfapi.in/mf';

// Input validation
const validateInputs = (fundId, benchmarkId) => {
  const errors = [];
  
  if (!fundId || !benchmarkId) {
    errors.push('Both fund and benchmark IDs are required');
  }
  
  if (fundId && !/^\d+$/.test(fundId)) {
    errors.push('Fund ID must be a number');
  }
  
  if (benchmarkId && !/^\d+$/.test(benchmarkId)) {
    errors.push('Benchmark ID must be a number');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

// Process NAV history and calculate monthly returns
const processNavHistory = (data) => {
  if (!data?.data?.length) {
    throw new Error('No NAV data available');
  }
  
  // Parse and sort data by date (oldest first)
  const history = data.data
    .map(item => ({
      date: item.date,
      nav: parseFloat(item.nav)
    }))
    .filter(item => !isNaN(item.nav))
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  
  if (history.length < 2) {
    throw new Error('Insufficient NAV data points');
  }
  
  // Calculate monthly returns
  const returns = [];
  for (let i = 1; i < history.length; i++) {
    const prevNav = history[i-1].nav;
    if (prevNav <= 0) continue; // Skip invalid NAV values
    
    const ret = (history[i].nav - prevNav) / prevNav;
    returns.push({
      date: history[i].date,
      return: ret
    });
  }
  
  return returns;
};

// Align fund and benchmark returns by date
const alignReturns = (fundReturns, benchmarkReturns) => {
  // Create a map of date to return for faster lookup
  const benchmarkMap = new Map(
    benchmarkReturns.map(item => [item.date, item.return])
  );
  
  // Align fund returns with benchmark returns
  const aligned = fundReturns
    .filter(item => benchmarkMap.has(item.date))
    .map(item => ({
      date: item.date,
      fundReturn: item.return,
      benchmarkReturn: benchmarkMap.get(item.date)
    }));
  
  if (aligned.length < MIN_DATA_POINTS) {
    throw new Error('Insufficient overlapping data points between fund and benchmark');
  }
  
  return aligned;
};

// Calculate alpha and beta
const calculateAlphaBeta = (alignedReturns) => {
  const returns = alignedReturns.map(r => ({
    fund: r.fundReturn,
    benchmark: r.benchmarkReturn
  }));
  
  // Calculate means
  const mean = (values) => values.reduce((sum, val) => sum + val, 0) / values.length;
  const meanFund = mean(returns.map(r => r.fund));
  const meanBenchmark = mean(returns.map(r => r.benchmark));
  
  // Calculate covariance and variance
  let covariance = 0;
  let variance = 0;
  
  for (const r of returns) {
    const fundDiff = r.fund - meanFund;
    const benchDiff = r.benchmark - meanBenchmark;
    covariance += fundDiff * benchDiff;
    variance += benchDiff * benchDiff;
  }
  
  covariance /= returns.length;
  variance /= returns.length;
  
  // Calculate beta and alpha
  const beta = variance === 0 ? null : covariance / variance;
  const alpha = beta === null 
    ? meanFund 
    : (meanFund - beta * meanBenchmark) * 12; // Annualized alpha
  
  // Calculate R-squared (coefficient of determination)
  const totalVariance = returns.reduce(
    (sum, r) => sum + Math.pow(r.fund - meanFund, 2), 0) / returns.length;
  const rSquared = variance === 0 || totalVariance === 0 
    ? 0 
    : Math.pow(covariance / Math.sqrt(variance * totalVariance), 2);
  
  return {
    alpha: alpha,
    beta: beta,
    rSquared: rSquared,
    dataPoints: returns.length,
    meanFundReturn: meanFund,
    meanBenchmarkReturn: meanBenchmark
  };
};

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const fundId = searchParams.get('fund');
    const benchmarkId = searchParams.get('bench');
    
    // Validate inputs
    const { isValid, errors } = validateInputs(fundId, benchmarkId);
    if (!isValid) {
      return NextResponse.json(
        { success: false, error: 'Invalid input parameters', details: errors },
        { status: 400 }
      );
    }
    
    // Fetch fund and benchmark data in parallel
    const [fundResponse, benchmarkResponse] = await Promise.all([
      fetch(`${API_BASE_URL}/${fundId}`),
      fetch(`${API_BASE_URL}/${benchmarkId}`)
    ]);
    
    // Check if API calls were successful
    if (!fundResponse.ok || !benchmarkResponse.ok) {
      const error = !fundResponse.ok ? 'fund' : 'benchmark';
      return NextResponse.json(
        { 
          success: false, 
          error: 'Failed to fetch data', 
          details: `Could not retrieve data for ${error} (ID: ${error === 'fund' ? fundId : benchmarkId})` 
        },
        { status: 502 }
      );
    }
    
    // Parse responses
    const [fundData, benchmarkData] = await Promise.all([
      fundResponse.json(),
      benchmarkResponse.json()
    ]);
    
    // Process NAV data
    const fundReturns = processNavHistory(fundData);
    const benchmarkReturns = processNavHistory(benchmarkData);
    
    // Align returns by date
    const alignedReturns = alignReturns(fundReturns, benchmarkReturns);
    
    // Calculate alpha, beta, and other metrics
    const metrics = calculateAlphaBeta(alignedReturns);
    
    // Prepare response
    const response = {
      success: true,
      data: {
        fund: {
          id: fundId,
          name: fundData.meta?.scheme_name || 'Unknown Fund',
          dataPoints: fundReturns.length,
          meanReturn: metrics.meanFundReturn
        },
        benchmark: {
          id: benchmarkId,
          name: benchmarkData.meta?.scheme_name || 'Unknown Benchmark',
          dataPoints: benchmarkReturns.length,
          meanReturn: metrics.meanBenchmarkReturn
        },
        metrics: {
          alpha: metrics.alpha !== null ? Number(metrics.alpha.toFixed(6)) : null,
          beta: metrics.beta !== null ? Number(metrics.beta.toFixed(6)) : null,
          rSquared: Number(metrics.rSquared.toFixed(6)),
          correlation: Number(Math.sqrt(metrics.rSquared).toFixed(6)),
          dataPoints: metrics.dataPoints,
          analysisPeriod: {
            startDate: alignedReturns[0]?.date || null,
            endDate: alignedReturns[alignedReturns.length - 1]?.date || null,
            months: Math.round(alignedReturns.length / 30.44) // Approximate
          }
        }
      },
      meta: {
        calculationDate: new Date().toISOString().split('T')[0],
        notes: [
          'Alpha is annualized (monthly alpha * 12)',
          'Beta and R-squared are calculated using monthly returns',
          `Analysis based on ${metrics.dataPoints} overlapping data points`
        ]
      }
    };
    
    return NextResponse.json(response);
    
  } catch (error) {
    console.error('Alpha-Beta calculation error:', error);
    
    // Handle specific error cases
    if (error.message.includes('Insufficient')) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Insufficient data',
          details: error.message
        },
        { status: 400 }
      );
    }
    
    return NextResponse.json(
      { 
        success: false, 
        error: 'Internal server error',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      },
      { status: 500 }
    );
  }
}

export { GET };