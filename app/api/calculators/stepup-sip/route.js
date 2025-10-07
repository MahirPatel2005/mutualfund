import { NextResponse } from 'next/server';
import { successResponse, errorResponse, roundToPrecision } from '../utils/response';

// Calculate future value of a step-up SIP
const calculateStepUpSIP = (initialAmount, annualRate, years, stepUpPercent, precision = 2) => {
  const monthlyRate = annualRate / 100 / 12; // Convert annual rate to monthly decimal
  const stepFactor = 1 + (stepUpPercent / 100);
  
  let futureValue = 0;
  let totalInvested = 0;
  let runningFutureValue = 0;
  const yearlyBreakdown = [];
  
  for (let year = 1; year <= years; year++) {
    // Calculate monthly investment for current year (increases annually)
    const yearlyMultiplier = Math.pow(stepFactor, year - 1);
    const monthlyInvestment = initialAmount * yearlyMultiplier;
    const yearlyInvestment = monthlyInvestment * 12;
    
    // Calculate future value of this year's investments
    let yearFutureValue = 0;
    const monthsInYear = 12;
    
    for (let month = 1; month <= monthsInYear; month++) {
      const monthsRemaining = (years - year) * 12 + (monthsInYear - month + 1);
      const monthlyFV = monthlyInvestment * Math.pow(1 + monthlyRate, monthsRemaining);
      yearFutureValue += monthlyFV;
    }
    
    runningFutureValue += yearFutureValue;
    totalInvested += yearlyInvestment;
    
    // Store yearly breakdown
    yearlyBreakdown.push({
      year,
      monthlyInvestment: roundToPrecision(monthlyInvestment, precision),
      yearlyInvestment: roundToPrecision(yearlyInvestment, precision),
      yearEndValue: roundToPrecision(runningFutureValue, precision)
    });
  }
  
  const gain = runningFutureValue - totalInvested;
  const absoluteReturn = (gain / totalInvested) * 100;
  const cagr = (Math.pow(runningFutureValue / totalInvested, 1/years) - 1) * 100;
  
  return {
    initialAmount: roundToPrecision(initialAmount, precision),
    years,
    annualRatePercent: roundToPrecision(annualRate, precision),
    stepUpPercent: roundToPrecision(stepUpPercent, precision),
    totalInvested: roundToPrecision(totalInvested, precision),
    maturityAmount: roundToPrecision(runningFutureValue, precision),
    totalGain: roundToPrecision(gain, precision),
    absoluteReturn: roundToPrecision(absoluteReturn, precision),
    cagr: roundToPrecision(cagr, precision),
    duration: {
      years,
      months: years * 12
    },
    yearlyBreakdown
  };
};

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    
    // Parse inputs with proper null/undefined handling
    const amount = searchParams.has('amount') ? parseFloat(searchParams.get('amount')) : null;
    const years = searchParams.has('years') ? parseFloat(searchParams.get('years')) : null;
    const rate = searchParams.has('rate') ? parseFloat(searchParams.get('rate')) : null;
    const step = searchParams.has('step') ? parseFloat(searchParams.get('step')) : 0;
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
    
    if (step < 0 || step > 100) {
      errors.push('step must be between 0 and 100');
    }
    
    if (errors.length > 0) {
      return NextResponse.json(
        errorResponse('Invalid input parameters', errors),
        { status: 400 }
      );
    }
    
    // Calculate values
    const result = calculateStepUpSIP(amount, rate, years, step, precision);
    
    return NextResponse.json(successResponse(result));
  } catch (error) {
    console.error('Step-up SIP calculation error:', error);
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
