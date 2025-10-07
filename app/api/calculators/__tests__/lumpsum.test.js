import { GET } from '../lumpsum/route';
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
    
    // Validate amount
    if (params.amount !== undefined && (isNaN(params.amount) || params.amount <= 0)) {
      errors.push('amount must be greater than 0');
    }
    
    // Validate years
    if (params.years !== undefined && (isNaN(params.years) || params.years <= 0)) {
      errors.push('years must be a positive number');
    }
    
    // Validate rate
    if (params.rate !== undefined && (isNaN(params.rate) || params.rate < -100 || params.rate > 100)) {
      errors.push('rate must be between -100 and 100');
    }
    
    // Validate compounding
    if (params.compounding && !['yearly', 'monthly'].includes(params.compounding)) {
      errors.push('compounding must be either yearly or monthly');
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
}));

describe('Lumpsum Calculator API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should calculate lumpsum with yearly compounding', async () => {
    const params = new URLSearchParams({
      amount: '100000',
      years: '10',
      rate: '12',
      compounding: 'yearly',
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(true);
    expect(responseData.data).toMatchObject({
      amount: 100000,
      years: 10,
      rate: 12,
      compounding: 'yearly',
    });
    
    // Verify the calculation structure
    expect(responseData.data.maturityAmount).toBeDefined();
    expect(responseData.data.totalGain).toBeDefined();
    expect(responseData.data.absoluteReturn).toBeDefined();
    expect(responseData.data.cagr).toBeDefined();
  });

  it('should calculate lumpsum with monthly compounding', async () => {
    const params = new URLSearchParams({
      amount: '100000',
      years: '10',
      rate: '12',
      compounding: 'monthly',
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(true);
    expect(responseData.data).toMatchObject({
      amount: 100000,
      years: 10,
      rate: 12,
      compounding: 'monthly',
    });
    
    // Monthly compounding should yield a higher return than yearly
    const yearlyParams = new URLSearchParams({
      amount: '100000',
      years: '10',
      rate: '12',
      compounding: 'yearly',
    });
    
    const yearlyRequest = { url: `http://test.com?${yearlyParams.toString()}` };
    const yearlyResponse = await GET(yearlyRequest);
    const yearlyData = await yearlyResponse.json();
    
    expect(parseFloat(responseData.data.maturityAmount)).toBeGreaterThan(
      parseFloat(yearlyData.data.maturityAmount)
    );
  });

  it('should validate required parameters', async () => {
    const params = new URLSearchParams({
      // Missing required 'amount' parameter
      years: '10',
      rate: '12',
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
      amount: '0',      // Invalid: must be > 0
      years: '0',       // Invalid: must be > 0
      rate: '120',      // Invalid: must be <= 100
      compounding: 'daily' // Invalid: must be yearly or monthly
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(false);
    expect(responseData.error).toBe('Invalid input parameters');
    expect(responseData.details).toContain('amount must be greater than 0');
    expect(responseData.details).toContain('years must be a positive number');
    expect(responseData.details).toContain('rate must be between -100 and 100');
    expect(responseData.details).toContain('compounding must be either yearly or monthly');
  });

  it('should respect precision parameter', async () => {
    const params = new URLSearchParams({
      amount: '100000',
      years: '10',
      rate: '12',
      precision: '0', // Round to whole numbers
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    // Check that values are rounded to 0 decimal places
    expect(responseData.data.maturityAmount).toBe(Math.round(responseData.data.maturityAmount));
    expect(responseData.data.totalGain).toBe(Math.round(responseData.data.totalGain));
    expect(responseData.data.absoluteReturn).toBe(Math.round(responseData.data.absoluteReturn));
    expect(responseData.data.cagr).toBe(Math.round(responseData.data.cagr));
  });
});
