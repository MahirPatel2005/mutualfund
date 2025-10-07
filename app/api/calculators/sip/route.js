import { NextResponse } from 'next/server';
import { successResponse, errorResponse, validateInputs, roundToPrecision, getTotalMonths } from '../utils/response';

/**
 * Calculate SIP future value using the formula:
 * FV = P * [((1 + i)^n - 1) / i] * (1 + i)
 * where P = sip amount, i = monthly rate, n = number of months
 */
const calculateSIP = (sip, annualRate, months, precision = 2) => {
  if (months === 0) return 0;
  
  const i = annualRate / 100 / 12; // Monthly rate in decimal
  
  // Handle zero interest rate case
  if (i === 0) {
    return roundToPrecision(sip * months, precision);
  }
  
  const fv = sip * ((Math.pow(1 + i, months) - 1) / i) * (1 + i);
  return roundToPrecision(fv, precision);
};

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    
    // Parse inputs with proper null/undefined handling
    const sip = searchParams.has('sip') ? parseFloat(searchParams.get('sip')) : null;
    const years = searchParams.has('years') ? parseFloat(searchParams.get('years')) : null;
    const months = searchParams.has('months') ? parseFloat(searchParams.get('months')) : null;
    const rate = searchParams.has('rate') ? parseFloat(searchParams.get('rate')) : null;
    const precision = searchParams.has('precision') 
      ? parseInt(searchParams.get('precision'), 10) 
      : 2;
    
    // Validate inputs
    const validation = { errors: [] };
    
    // Check required fields
    if (sip === null || isNaN(sip)) {
      validation.errors.push('sip is required');
    } else if (sip <= 0) {
      validation.errors.push('sip must be greater than 0');
    }
    
    if (rate === null || isNaN(rate)) {
      validation.errors.push('rate is required');
    } else if (rate < -100 || rate > 100) {
      validation.errors.push('rate must be between -100 and 100');
    }
    
    const totalMonths = getTotalMonths(years, months);
    if (totalMonths <= 0) {
      validation.errors.push('Either years or months must be provided and positive');
    }
    
    if (validation.errors.length > 0) {
      return NextResponse.json(
        errorResponse('Invalid input parameters', validation.errors),
        { status: 400 }
      );
    }
    
    // Calculate values
    const maturityAmount = calculateSIP(sip, rate, totalMonths, precision);
    const totalInvested = roundToPrecision(sip * totalMonths, precision);
    const gain = roundToPrecision(maturityAmount - totalInvested, precision);
    
    // Prepare response
    const responseData = {
      sip: roundToPrecision(sip, precision),
      years: years || Math.floor(totalMonths / 12),
      months: totalMonths,
      annualRatePercent: roundToPrecision(rate, precision),
      periodicRate: roundToPrecision(rate / 12, precision), // Monthly rate as percentage
      totalInvested,
      maturityAmount,
      gain,
    };
    
    return NextResponse.json(successResponse(responseData));
    
  } catch (error) {
    console.error('SIP calculation error:', error);
    return NextResponse.json(
      errorResponse('Internal server error', [error.message]),
      { status: 500 }
    );
  }
}
