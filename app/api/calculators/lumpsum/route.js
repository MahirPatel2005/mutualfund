import { NextResponse } from 'next/server';
import { successResponse, errorResponse, roundToPrecision } from '../utils/response';

// Calculate future value with compounding
const calculateLumpsum = (amount, rate, years, compounding = 'yearly', precision = 2) => {
  const decimalRate = rate / 100; // Convert percentage to decimal
  let futureValue;
  
  if (compounding === 'monthly') {
    const months = years * 12;
    const monthlyRate = decimalRate / 12;
    futureValue = amount * Math.pow(1 + monthlyRate, months);
  } else {
    // Yearly compounding
    futureValue = amount * Math.pow(1 + decimalRate, years);
  }
  
  const totalGain = futureValue - amount;
  const absoluteReturn = (totalGain / amount) * 100;
  const cagr = (Math.pow(futureValue / amount, 1 / years) - 1) * 100;
  
  return {
    amount: roundToPrecision(amount, precision),
    years,
    rate: roundToPrecision(rate, precision),
    compounding,
    maturityAmount: roundToPrecision(futureValue, precision),
    totalGain: roundToPrecision(totalGain, precision),
    absoluteReturn: roundToPrecision(absoluteReturn, precision),
    cagr: roundToPrecision(cagr, precision),
    duration: {
      years,
      months: years * 12
    }
  };
};

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    
    // Parse inputs with proper null/undefined handling
    const amount = searchParams.has('amount') ? parseFloat(searchParams.get('amount')) : null;
    const years = searchParams.has('years') ? parseFloat(searchParams.get('years')) : null;
    const rate = searchParams.has('rate') ? parseFloat(searchParams.get('rate')) : null;
    const compounding = searchParams.has('compounding') 
      ? searchParams.get('compounding').toLowerCase() 
      : 'yearly';
    const precision = searchParams.has('precision') 
      ? parseInt(searchParams.get('precision'), 10) 
      : 2;
    
    // Validate inputs
    const errors = [];
    
    // Check required fields
    if (amount === null || isNaN(amount)) {
      errors.push('Missing required field: amount');
    } else if (amount <= 0) {
      errors.push('amount must be greater than 0');
    }
    
    if (years === null || isNaN(years)) {
      errors.push('Missing required field: years');
    } else if (years <= 0) {
      errors.push('years must be a positive number');
    }
    
    if (rate === null || isNaN(rate)) {
      errors.push('Missing required field: rate');
    } else if (rate < -100 || rate > 100) {
      errors.push('rate must be between -100 and 100');
    }
    
    if (!['yearly', 'monthly'].includes(compounding)) {
      errors.push('compounding must be either yearly or monthly');
    }
    
    if (errors.length > 0) {
      return NextResponse.json(
        errorResponse('Invalid input parameters', errors),
        { status: 400 }
      );
    }
    
    // Calculate values
    const result = calculateLumpsum(amount, rate, years, compounding, precision);
    
    return NextResponse.json(successResponse(result));
    
  } catch (error) {
    console.error('Lumpsum calculation error:', error);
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