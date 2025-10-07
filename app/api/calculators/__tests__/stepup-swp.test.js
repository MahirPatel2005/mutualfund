import { GET } from '../stepup-swp/route';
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
    
    // Validate initial amount
    if (params.initial !== undefined && (isNaN(params.initial) || params.initial <= 0)) {
      errors.push('initial must be greater than 0');
    }
    
    // Validate initial withdrawal amount
    if (params.initialWithdrawal !== undefined && (isNaN(params.initialWithdrawal) || params.initialWithdrawal <= 0)) {
      errors.push('initialWithdrawal must be greater than 0');
    }
    
    // Validate rate
    if (params.rate !== undefined && (isNaN(params.rate) || params.rate < -100 || params.rate > 100)) {
      errors.push('rate must be between -100 and 100');
    }
    
    // Validate years or months
    if (params.years === undefined && params.months === undefined) {
      errors.push('Either years or months must be specified');
    }
    
    if (params.years !== undefined && (isNaN(params.years) || params.years <= 0)) {
      errors.push('years must be a positive number');
    }
    
    if (params.months !== undefined && (isNaN(params.months) || params.months <= 0)) {
      errors.push('months must be a positive number');
    }
    
    // Validate step-up percentage if provided
    if (params.stepup_percent !== undefined && (isNaN(params.stepup_percent) || params.stepup_percent < 0)) {
      errors.push('stepup_percent must be a non-negative number');
    }
    
    // Validate step-up interval if provided
    if (params.stepup_interval_months !== undefined && 
        (isNaN(params.stepup_interval_months) || params.stepup_interval_months <= 0)) {
      errors.push('stepup_interval_months must be a positive number');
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

describe('Step-up SWP Calculator API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should calculate Step-up SWP with yearly parameters', async () => {
    const params = new URLSearchParams({
      initial: '1000000',
      initialWithdrawal: '10000',
      rate: '8',
      years: '10',
      stepup_percent: '5',
      stepup_interval_months: '12',
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(true);
    expect(responseData.data).toMatchObject({
      initial: 1000000,
      initialWithdrawal: 10000,
      rate: 8,
      years: 10,
      stepup_percent: 5,
      stepup_interval_months: 12,
    });
    
    // Verify the calculation structure
    expect(responseData.data.months).toBe(120);
    expect(responseData.data.finalAmount).toBeDefined();
    expect(responseData.data.totalWithdrawn).toBeDefined();
    expect(responseData.data.monthlyBreakdown).toBeDefined();
    expect(Array.isArray(responseData.data.monthlyBreakdown)).toBe(true);
    
    // Verify step-up logic
    const monthlyBreakdown = responseData.data.monthlyBreakdown;
    const firstWithdrawal = monthlyBreakdown[0].withdrawal;
    const secondYearFirstWithdrawal = monthlyBreakdown[12].withdrawal;
    
    // With 5% step-up, second year's withdrawal should be higher
    expect(secondYearFirstWithdrawal).toBeGreaterThan(firstWithdrawal);
    
    // Calculate expected step-up (5% increase)
    const expectedStepUp = firstWithdrawal * 1.05;
    expect(secondYearFirstWithdrawal).toBeCloseTo(expectedStepUp, 2);
  });

  it('should calculate Step-up SWP with monthly parameters', async () => {
    const params = new URLSearchParams({
      initial: '500000',
      initialWithdrawal: '5000',
      rate: '6',
      months: '60',
      stepup_percent: '3',
      stepup_interval_months: '6',
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(true);
    expect(responseData.data).toMatchObject({
      initial: 500000,
      initialWithdrawal: 5000,
      rate: 6,
      months: 60,
      stepup_percent: 3,
      stepup_interval_months: 6,
    });
    
    // Verify the calculation structure
    expect(responseData.data.monthlyBreakdown.length).toBe(60);
    
    // Verify step-up logic
    const monthlyBreakdown = responseData.data.monthlyBreakdown;
    const firstWithdrawal = monthlyBreakdown[0].withdrawal;
    const firstStepUpWithdrawal = monthlyBreakdown[6].withdrawal; // After 6 months
    
    // With 3% step-up, withdrawal after 6 months should be higher
    expect(firstStepUpWithdrawal).toBeGreaterThan(firstWithdrawal);
    
    // Calculate expected step-up (3% increase)
    const expectedStepUp = firstWithdrawal * 1.03;
    expect(firstStepUpWithdrawal).toBeCloseTo(expectedStepUp, 2);
  });

  it('should validate required parameters', async () => {
    const params = new URLSearchParams({
      // Missing required 'initial' and 'initialWithdrawal' parameters
      rate: '8',
      years: '10',
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(false);
    expect(responseData.error).toBe('Invalid input parameters');
    expect(responseData.details).toContain('Missing required field: initial');
    expect(responseData.details).toContain('Missing required field: initialWithdrawal');
  });

  it('should validate parameter constraints', async () => {
    const params = new URLSearchParams({
      initial: '0',           // Invalid: must be > 0
      initialWithdrawal: '-1000', // Invalid: must be > 0
      rate: '150',            // Invalid: must be <= 100
      years: '0',             // Invalid: must be > 0
      stepup_percent: '-5',   // Invalid: must be >= 0
      stepup_interval_months: '0' // Invalid: must be > 0
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(false);
    expect(responseData.error).toBe('Invalid input parameters');
    expect(responseData.details).toContain('initial must be greater than 0');
    expect(responseData.details).toContain('initialWithdrawal must be greater than 0');
    expect(responseData.details).toContain('rate must be between -100 and 100');
    expect(responseData.details).toContain('Either years or months must be a positive number');
    expect(responseData.details).toContain('stepup_percent must be a non-negative number');
    expect(responseData.details).toContain('stepup_interval_months must be a positive number');
  });

  it('should handle zero step-up percentage', async () => {
    const params = new URLSearchParams({
      initial: '1000000',
      initialWithdrawal: '10000',
      rate: '8',
      years: '5',
      stepup_percent: '0', // No step-up
      stepup_interval_months: '12',
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    expect(responseData.success).toBe(true);
    
    // With 0% step-up, all withdrawals should be the same as initialWithdrawal
    const monthlyBreakdown = responseData.data.monthlyBreakdown;
    const firstWithdrawal = monthlyBreakdown[0].withdrawal;
    const lastWithdrawal = monthlyBreakdown[monthlyBreakdown.length - 1].withdrawal;
    
    expect(firstWithdrawal).toBe(10000);
    expect(lastWithdrawal).toBe(10000);
  });

  it('should respect precision parameter', async () => {
    const params = new URLSearchParams({
      initial: '1000000',
      initialWithdrawal: '10000',
      rate: '8',
      years: '5',
      stepup_percent: '5',
      stepup_interval_months: '12',
      precision: '0', // Round to whole numbers
    });

    const request = { url: `http://test.com?${params.toString()}` };
    const response = await GET(request);
    const responseData = await response.json();

    // Check that values are rounded to 0 decimal places
    expect(responseData.data.finalAmount).toBe(Math.round(responseData.data.finalAmount));
    expect(responseData.data.totalWithdrawn).toBe(Math.round(responseData.data.totalWithdrawn));
    
    // Check a few monthly breakdown entries
    const monthlyBreakdown = responseData.data.monthlyBreakdown;
    expect(monthlyBreakdown[0].endingBalance).toBe(Math.round(monthlyBreakdown[0].endingBalance));
    expect(monthlyBreakdown[1].withdrawal).toBe(Math.round(monthlyBreakdown[1].withdrawal));
  });
});
