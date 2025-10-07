import { NextResponse } from 'next/server';
import { successResponse, errorResponse, roundToPrecision } from '../utils/response';

// Helper function to add months to a date in UTC
const addMonthsUTC = (date, months) => {
  const result = new Date(date);
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
};

// Calculate Step-up SWP details
const calculateStepUpSWP = (params) => {
  const {
    initial,
    initialWithdrawal,
    rate,
    years,
    months,
    stepup_percent = 0,
    stepup_interval_months = 12,
    precision = 2
  } = params;
  
  // Calculate total months
  const totalMonths = years ? years * 12 : months;
  const monthlyRate = rate / 12 / 100;
  const stepFactor = 1 + (stepup_percent / 100);
  
  let currentBalance = initial;
  let currentWithdrawal = initialWithdrawal;
  let totalWithdrawn = 0;
  const monthlyBreakdown = [];
  
  // Calculate month by month
  for (let month = 1; month <= totalMonths; month++) {
    // Calculate withdrawal for current month (with step-up if applicable)
    const stepUpMultiplier = stepup_percent > 0 
      ? Math.pow(stepFactor, Math.floor((month - 1) / stepup_interval_months))
      : 1;
    
    currentWithdrawal = initialWithdrawal * stepUpMultiplier;
    
    // Calculate interest for the month (on beginning balance)
    const monthlyInterest = currentBalance * monthlyRate;
    
    // Calculate ending balance after withdrawal
    const endingBalance = currentBalance + monthlyInterest - currentWithdrawal;
    
    // Add to breakdown
    monthlyBreakdown.push({
      month,
      beginningBalance: roundToPrecision(currentBalance, precision),
      interestEarned: roundToPrecision(monthlyInterest, precision),
      withdrawal: roundToPrecision(currentWithdrawal, precision),
      endingBalance: roundToPrecision(endingBalance, precision),
      isStepUp: stepup_percent > 0 && (month - 1) % stepup_interval_months === 0 && month > 1
    });
    
    // Update running totals
    totalWithdrawn += currentWithdrawal;
    currentBalance = endingBalance;
    
    // Stop if balance goes to zero or negative
    if (currentBalance <= 0) {
      // Adjust the last entry if balance went negative
      if (currentBalance < 0) {
        monthlyBreakdown[monthlyBreakdown.length - 1].endingBalance = 0;
        monthlyBreakdown[monthlyBreakdown.length - 1].withdrawal += currentBalance;
        totalWithdrawn += currentBalance;
      }
      break;
    }
  }
  
  // Calculate final values
  const finalAmount = monthlyBreakdown.length > 0 
    ? monthlyBreakdown[monthlyBreakdown.length - 1].endingBalance 
    : 0;
  
  const exhausted = finalAmount <= 0;
  const monthsSurvived = monthlyBreakdown.length;
  
  return {
    initial: roundToPrecision(initial, precision),
    initialWithdrawal: roundToPrecision(initialWithdrawal, precision),
    rate: roundToPrecision(rate, precision),
    years: years || Math.ceil(months / 12),
    months: totalMonths,
    finalAmount: roundToPrecision(finalAmount, precision),
    totalWithdrawn: roundToPrecision(totalWithdrawn, precision),
    totalInterest: roundToPrecision(totalWithdrawn - (initial - (exhausted ? 0 : finalAmount)), precision),
    exhausted,
    monthsSurvived,
    monthlyBreakdown: monthlyBreakdown.slice(0, 120), // Limit to first 120 months for performance
    stepup_percent: roundToPrecision(stepup_percent, 2),
    stepup_interval_months: Math.max(1, Math.floor(stepup_interval_months)),
    precision
  };
};

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    
    // Parse inputs with proper null/undefined handling
    const initial = searchParams.has('initial') ? parseFloat(searchParams.get('initial')) : null;
    const initialWithdrawal = searchParams.has('initialWithdrawal') 
      ? parseFloat(searchParams.get('initialWithdrawal')) 
      : (searchParams.has('withdrawal') ? parseFloat(searchParams.get('withdrawal')) : null);
    const rate = searchParams.has('rate') ? parseFloat(searchParams.get('rate')) : 0;
    const years = searchParams.has('years') ? parseFloat(searchParams.get('years')) : null;
    const months = searchParams.has('months') ? parseFloat(searchParams.get('months')) : null;
    const stepup_percent = searchParams.has('stepup_percent') 
      ? parseFloat(searchParams.get('stepup_percent')) 
      : 0;
    const stepup_interval_months = searchParams.has('stepup_interval_months')
      ? parseInt(searchParams.get('stepup_interval_months'), 10)
      : 12;
    const precision = searchParams.has('precision')
      ? parseInt(searchParams.get('precision'), 10)
      : 2;
    
    // Validate inputs
    const errors = [];
    
    // Check required fields
    if (initial === null || isNaN(initial)) {
      errors.push('Missing required field: initial');
    } else if (initial <= 0) {
      errors.push('initial must be greater than 0');
    }
    
    if (initialWithdrawal === null || isNaN(initialWithdrawal)) {
      errors.push('Missing required field: initialWithdrawal');
    } else if (initialWithdrawal <= 0) {
      errors.push('initialWithdrawal must be greater than 0');
    }
    
    if (isNaN(rate) || rate < -100 || rate > 100) {
      errors.push('rate must be between -100 and 100');
    }
    
    if ((years === null || isNaN(years) || years <= 0) && 
        (months === null || isNaN(months) || months <= 0)) {
      errors.push('Either years or months must be a positive number');
    }
    
    if (stepup_percent < 0) {
      errors.push('stepup_percent must be a non-negative number');
    }
    
    if (stepup_interval_months <= 0) {
      errors.push('stepup_interval_months must be a positive number');
    }
    
    if (precision < 0 || precision > 10) {
      errors.push('precision must be between 0 and 10');
    }
    
    if (errors.length > 0) {
      return NextResponse.json(
        errorResponse('Invalid input parameters', errors),
        { status: 400 }
      );
    }
    
    // Calculate Step-up SWP
    const result = calculateStepUpSWP({
      initial,
      initialWithdrawal,
      rate,
      years,
      months,
      stepup_percent,
      stepup_interval_months,
      precision
    });
    
    return NextResponse.json(successResponse(result));
    
  } catch (error) {
    console.error('Step-up SWP calculation error:', error);
    return NextResponse.json(
      errorResponse(
        'Internal server error',
        process.env.NODE_ENV === 'development' ? [error.message] : []
      ),
      { status: 500 }
    );
  }
}
