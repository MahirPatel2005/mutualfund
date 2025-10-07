import { NextResponse } from 'next/server';
import { 
  fetchFundData, 
  getRateInfo, 
  formatResponse, 
  validateRequiredFields, 
  roundToTwoDecimals
} from '@/lib/calculatorUtils';

/**
 * Step-up SIP Calculator API
 * Calculates the future value of a Step-up Systematic Investment Plan (SIP)
 * where the investment amount increases by a fixed percentage each year
 */
export async function POST(request, { params }) {
  try {
    const { code } = params;
    const requestBody = await request.json();

    // Validate request
    try {
      validateRequiredFields(requestBody, ['initialMonthlyAmount', 'stepUpPct', 'years']);
    } catch (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    const { initialMonthlyAmount, stepUpPct, years } = requestBody;

    // Validate numeric inputs
    if (isNaN(initialMonthlyAmount) || initialMonthlyAmount <= 0 || 
        isNaN(stepUpPct) || stepUpPct < 0 || 
        isNaN(years) || years <= 0) {
      return NextResponse.json(
        { error: 'initialMonthlyAmount, stepUpPct, and years must be positive numbers' },
        { status: 400 }
      );
    }

    // Fetch fund data and get rate
    const fundData = await fetchFundData(code);
    const { rate, usedFallbackRate, rateSource } = getRateInfo(fundData, requestBody);
    
    // Convert annual rate to monthly and to decimal
    const monthlyRate = rate / 12 / 100;
    const stepUpFactor = 1 + (stepUpPct / 100);
    
    let futureValue = 0;
    let currentMonthlyAmount = initialMonthlyAmount;
    let totalInvested = 0;
    
    // Calculate for each year
    for (let year = 1; year <= years; year++) {
      const monthsInYear = year === years ? 12 : 12; // Handle partial years if needed
      
      // Calculate future value of this year's monthly investments (annuity due)
      const yearFutureValue = currentMonthlyAmount * 
        ((Math.pow(1 + monthlyRate, 12) - 1) / monthlyRate) * 
        Math.pow(1 + monthlyRate, (years - year) * 12);
      
      futureValue += yearFutureValue;
      totalInvested += currentMonthlyAmount * 12;
      
      // Increase monthly amount for next year
      currentMonthlyAmount *= stepUpFactor;
    }
    
    const gain = futureValue - totalInvested;
    const absoluteReturnPct = (gain / totalInvested) * 100;

    // Prepare response
    const response = formatResponse(
      code,
      fundData.name,
      rate,
      usedFallbackRate,
      {
        initialMonthlyAmount: roundToTwoDecimals(initialMonthlyAmount),
        stepUpPct: roundToTwoDecimals(stepUpPct),
        years,
        finalMonthlyAmount: roundToTwoDecimals(initialMonthlyAmount * Math.pow(stepUpFactor, years - 1))
      },
      {
        invested: roundToTwoDecimals(totalInvested),
        value: roundToTwoDecimals(futureValue),
        gain: roundToTwoDecimals(gain),
        absoluteReturnPct: roundToTwoDecimals(absoluteReturnPct),
        rateSource
      }
    );

    return NextResponse.json(response);

  } catch (error) {
    console.error('Error in Step-up SIP calculator:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}

export { POST };
