import { GET } from '../sip/route';
import { NextResponse } from 'next/server';

// Mock NextResponse
jest.mock('next/server', () => ({
  NextResponse: {
    json: jest.fn().mockImplementation((data) => ({
      ...data,
      json: () => Promise.resolve(data),
    })),
  },
}));

// Mock the response utilities
jest.mock('../utils/response', () => ({
  successResponse: (data) => ({
    success: true,
    data,
    error: null,
    details: null,
  }),
  errorResponse: (message, details = []) => ({
    success: false,
    data: null,
    error: message,
    details,
  }),
  validateInputs: (params, requiredFields) => {
    const errors = [];
    
    // Check required fields
    requiredFields.forEach(field => {
      if (params[field] === undefined || params[field] === null || params[field] === '') {
        errors.push(`Missing required field: ${field}`);
      }
    });
    
    // Validate rate
    if (params.rate !== undefined && (isNaN(params.rate) || params.rate < -100 || params.rate > 100)) {
      errors.push('rate must be a number between -100 and 100');
    }
    
    // Validate years and months
    if (params.years !== undefined && (isNaN(params.years) || params.years < 0)) {
      errors.push('years must be a positive number');
    }
    
    if (params.months !== undefined && (isNaN(params.months) || params.months < 0)) {
      errors.push('months must be a positive number');
    }
    
    return {
      isValid: errors.length === 0,
      errors,
    };
  },
  roundToPrecision: (value, precision = 2) => {
    const factor = Math.pow(10, precision);
    return Math.round((value + Number.EPSILON) * factor) / factor;
  },
  getTotalMonths: (years, months) => {
    let total = 0;
    if (years) total += years * 12;
    if (months) total += months;
    return Math.round(total);
  },
}));

describe('SIP Calculator API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should calculate SIP with valid inputs (years)', async () => {
    const params = new URLSearchParams({
      sip: '10000',
      years: '10',
      rate: '12',
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(true);
    expect(responseData.data).toMatchObject({
      sip: 10000,
      years: 10,
      months: 120,
      annualRatePercent: 12,
      periodicRate: 1, // 12% / 12 months = 1% per month
    });
    
    // Verify the calculation is approximately correct
    expect(responseData.data.maturityAmount).toBeCloseTo(2323390.76, 0.01);
    expect(responseData.data.totalInvested).toBe(1200000);
    expect(responseData.data.gain).toBeCloseTo(1123390.76, 0.01);
  });

  it('should calculate SIP with valid inputs (months)', async () => {
    const params = new URLSearchParams({
      sip: '5000',
      months: '24',
      rate: '12',
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(true);
    expect(responseData.data).toMatchObject({
      sip: 5000,
      years: 2,
      months: 24,
      annualRatePercent: 12,
      periodicRate: 1,
    });
  });

  it('should handle zero interest rate', async () => {
    const params = new URLSearchParams({
      sip: '1000',
      years: '1',
      rate: '0',
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(true);
    expect(responseData.data.maturityAmount).toBe(12000); // 1000 * 12 months
    expect(responseData.data.totalInvested).toBe(12000);
    expect(responseData.data.gain).toBe(0);
  });

  it('should validate required parameters', async () => {
    const params = new URLSearchParams({
      // Missing required 'sip' parameter
      years: '10',
      rate: '12',
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(false);
    expect(responseData.error).toBe('Invalid input parameters');
    expect(responseData.details).toContain('sip is required');
  });

  it('should validate parameter constraints', async () => {
    const params = new URLSearchParams({
      sip: '0', // Invalid: must be > 0
      years: '0', // Invalid: must be > 0
      rate: '120', // Invalid: must be <= 100
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(false);
    expect(responseData.error).toBe('Invalid input parameters');
    expect(responseData.details).toContain('sip must be greater than 0');
    expect(responseData.details).toContain('rate must be between -100 and 100');
  });

  it('should respect precision parameter', async () => {
    const params = new URLSearchParams({
      sip: '10000',
      years: '10',
      rate: '12',
      precision: '0', // Round to whole numbers
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    // Check that values are rounded to 0 decimal places
    expect(responseData.data.maturityAmount).toBe(Math.round(responseData.data.maturityAmount));
    expect(responseData.data.totalInvested).toBe(1200000);
  });
});
