/**
 * Utility functions for calculator API responses
 */

/**
 * Creates a successful response object
 * @param {Object} data - The response data
 * @returns {Object} Formatted success response
 */
export const successResponse = (data) => ({
  success: true,
  data,
  error: null,
  details: null,
});

/**
 * Creates an error response object
 * @param {string} message - Error message
 * @param {Array<string>} [details=[]] - Additional error details
 * @param {number} [statusCode=400] - HTTP status code
 * @returns {Object} Formatted error response
 */
export const errorResponse = (message, details = [], statusCode = 400) => ({
  success: false,
  data: null,
  error: message,
  details: Array.isArray(details) ? details : [details],
  statusCode,
});

/**
 * Validates common calculator inputs
 * @param {Object} params - Input parameters
 * @param {Array<string>} requiredFields - List of required field names
 * @returns {{isValid: boolean, errors: Array<string>}} Validation result
 */
export const validateInputs = (params, requiredFields = []) => {
  const errors = [];
  const {
    years,
    months,
    rate,
    precision = 2,
    ...restParams
  } = params;

  // Check required fields
  requiredFields.forEach(field => {
    if (restParams[field] === undefined || restParams[field] === null || restParams[field] === '') {
      errors.push(`Missing required field: ${field}`);
    }
  });

  // Check numeric fields
  if (years !== undefined && (isNaN(years) || years <= 0)) {
    errors.push('years must be a positive number');
  }
  
  if (months !== undefined && (isNaN(months) || months <= 0)) {
    errors.push('months must be a positive number');
  }

  if (rate !== undefined && (isNaN(rate) || rate < -100 || rate > 100)) {
    errors.push('rate must be a number between -100 and 100');
  }

  if (precision !== undefined && (isNaN(precision) || !Number.isInteger(precision) || precision < 0)) {
    errors.push('precision must be a non-negative integer');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Rounds a number to the specified precision
 * @param {number} value - The number to round
 * @param {number} precision - Number of decimal places
 * @returns {number} Rounded number
 */
export const roundToPrecision = (value, precision = 2) => {
  const factor = 10 ** precision;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

/**
 * Calculates the number of months from years and months parameters
 * @param {number} [years] - Number of years
 * @param {number} [months] - Number of months
 * @returns {number} Total number of months
 */
export const getTotalMonths = (years, months) => {
  if (months !== undefined && months !== null) {
    return Math.round(months);
  }
  if (years !== undefined && years !== null) {
    return Math.round(years * 12);
  }
  return 0;
};
