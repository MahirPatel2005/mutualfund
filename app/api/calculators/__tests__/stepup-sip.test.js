import { GET } from '../stepup-sip/route';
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
      errors.push('rate must be between -100 and 100');
    }
    
    // Validate years and step
    if (params.years !== undefined && (isNaN(params.years) || params.years <= 0)) {
      errors.push('years must be a positive number');
    }
    
    if (params.step !== undefined && (isNaN(params.step) || params.step < 0 || params.step > 100)) {
      errors.push('step must be between 0 and 100');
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
  getTotalMonths: (years) => years * 12,
}));

describe('Step-up SIP Calculator API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should calculate step-up SIP with valid inputs', async () => {
    const params = new URLSearchParams({
      amount: '10000',
      years: '5',
      rate: '12',
      step: '10',
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(true);
    expect(responseData.data).toMatchObject({
      initialAmount: 10000,
      years: 5,
      annualRatePercent: 12,
      stepUpPercent: 10,
    });
    
    // Verify the calculation structure
    expect(responseData.data.maturityAmount).toBeDefined();
    expect(responseData.data.totalInvested).toBeDefined();
    expect(responseData.data.totalGain).toBeDefined();
    expect(Array.isArray(responseData.data.yearlyBreakdown)).toBe(true);
    expect(responseData.data.yearlyBreakdown.length).toBe(5);
  });

  it('should validate required parameters', async () => {
    const params = new URLSearchParams({
      // Missing required 'amount' parameter
      years: '5',
      rate: '12',
      step: '10',
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(false);
    expect(responseData.error).toBe('Invalid input parameters');
    expect(responseData.details).toContain('Missing required field: amount');
  });

  it('should validate parameter constraints', async () => {
    const params = new URLSearchParams({
      amount: '0', // Invalid: must be > 0
      years: '0',  // Invalid: must be > 0
      rate: '120', // Invalid: must be <= 100
      step: '-5',  // Invalid: must be >= 0
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(false);
    expect(responseData.error).toBe('Invalid input parameters');
    expect(responseData.details).toContain('amount must be greater than 0');
    expect(responseData.details).toContain('years must be a positive number');
    expect(responseData.details).toContain('rate must be between -100 and 100');
    expect(responseData.details).toContain('step must be between 0 and 100');
  });

  it('should respect precision parameter', async () => {
    const params = new URLSearchParams({
      amount: '10000',
      years: '5',
      rate: '12',
      step: '10',
      precision: '0', // Round to whole numbers
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    // Check that values are rounded to 0 decimal places
    expect(responseData.data.maturityAmount).toBe(Math.round(responseData.data.maturityAmount));
    expect(responseData.data.totalInvested).toBe(Math.round(responseData.data.totalInvested));
  });

  it('should handle zero step-up percentage', async () => {
    const params = new URLSearchParams({
      amount: '10000',
      years: '5',
      rate: '12',
      step: '0', // No step-up
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(true);
    
    // With 0% step-up, all yearly investments should be the same
    const yearlyInvestments = responseData.data.yearlyBreakdown.map(y => y.yearlyInvestment);
    const uniqueInvestments = [...new Set(yearlyInvestments)];
    expect(uniqueInvestments.length).toBe(1);
  });
});
