/**
 * Utility functions for fund-related calculations
 */

const DEFAULT_RETURN_RATE = 8.0; // Default fallback annual return rate in percentage

/**
 * Fetches fund data by scheme code
 * @param {string} code - The scheme code
 * @returns {Promise<Object>} Fund data including expected return rate
 */
async function fetchFundData(code) {
  try {
    // Try to use the existing fetchScheme function if available
    if (typeof fetchScheme === 'function') {
      const data = await fetchScheme(code);
      if (data && data.expectedAnnualReturnPct) {
        return {
          code,
          name: data.name || `Fund ${code}`,
          expectedAnnualReturnPct: parseFloat(data.expectedAnnualReturnPct)
        };
      }
    }
    
    // Fallback to a placeholder function if fetchScheme is not available
    return {
      code,
      name: `Fund ${code}`,
      expectedAnnualReturnPct: DEFAULT_RETURN_RATE
    };
  } catch (error) {
    console.error(`Error fetching fund data for code ${code}:`, error);
    // Return default data on error
    return {
      code,
      name: `Fund ${code}`,
      expectedAnnualReturnPct: DEFAULT_RETURN_RATE,
      error: error.message
    };
  }
}

/**
 * Gets the rate to use for calculations
 * @param {Object} fundData - Fund data from fetchFundData
 * @param {Object} requestBody - The request body that might contain rate override
 * @returns {Object} Object with rate and metadata
 */
function getRateInfo(fundData, requestBody = {}) {
  const rateFromBody = parseFloat(requestBody.rate);
  
  if (!isNaN(rateFromBody) && rateFromBody > 0) {
    return {
      rate: rateFromBody,
      usedFallbackRate: false,
      rateSource: 'override'
    };
  }
  
  return {
    rate: fundData.expectedAnnualReturnPct,
    usedFallbackRate: fundData.expectedAnnualReturnPct === DEFAULT_RETURN_RATE && !fundData.error,
    rateSource: fundData.error ? 'default' : 'fund'
  };
}

/**
 * Formats the response object
 * @param {string} code - Fund code
 * @param {string} name - Fund name
 * @param {number} rate - Rate used for calculations
 * @param {boolean} usedFallbackRate - Whether the default rate was used
 * @param {Object} inputs - Input parameters
 * @param {Object} results - Calculation results
 * @returns {Object} Formatted response
 */
function formatResponse(code, name, rate, usedFallbackRate, inputs, results) {
  return {
    fund: {
      code,
      name,
      usedRatePct: rate,
      usedFallbackRate,
      rateSource: usedFallbackRate ? 'default' : 'fund'
    },
    inputs: { ...inputs },
    results: { ...results }
  };
}

/**
 * Validates required fields in the request body
 * @param {Object} body - Request body
 * @param {string[]} requiredFields - Array of required field names
 * @throws {Error} If validation fails
 */
function validateRequiredFields(body, requiredFields) {
  const missingFields = [];
  
  for (const field of requiredFields) {
    if (body[field] === undefined || body[field] === null || body[field] === '') {
      missingFields.push(field);
    }
  }
  
  if (missingFields.length > 0) {
    throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
  }
}

/**
 * Rounds a number to 2 decimal places
 * @param {number} num - Number to round
 * @returns {number} Rounded number
 */
function roundToTwoDecimals(num) {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates the future value of a series of payments (annuity due)
 * @param {number} payment - Payment amount per period
 * @param {number} ratePerPeriod - Interest rate per period (as a decimal)
 * @param {number} numberOfPeriods - Total number of periods
 * @returns {number} Future value
 */
function calculateFutureValueAnnuityDue(payment, ratePerPeriod, numberOfPeriods) {
  if (ratePerPeriod === 0) {
    return payment * numberOfPeriods;
  }
  return payment * ((Math.pow(1 + ratePerPeriod, numberOfPeriods) - 1) / ratePerPeriod) * (1 + ratePerPeriod);
}

/**
 * Calculates the future value of a lump sum investment
 * @param {number} principal - Initial investment amount
 * @param {number} annualRate - Annual interest rate (as a decimal)
 * @param {number} years - Number of years
 * @param {number} [compoundsPerYear=12] - Number of compounding periods per year
 * @returns {number} Future value
 */
function calculateFutureValueLumpsum(principal, annualRate, years, compoundsPerYear = 12) {
  const ratePerPeriod = annualRate / compoundsPerYear;
  const numberOfPeriods = years * compoundsPerYear;
  return principal * Math.pow(1 + ratePerPeriod, numberOfPeriods);
}

module.exports = {
  fetchFundData,
  getRateInfo,
  formatResponse,
  validateRequiredFields,
  roundToTwoDecimals,
  calculateFutureValueAnnuityDue,
  calculateFutureValueLumpsum,
  DEFAULT_RETURN_RATE
};
