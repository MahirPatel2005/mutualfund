import { NextResponse } from 'next/server';
import { 
  fetchFundData, 
  getRateInfo, 
  formatResponse, 
  validateRequiredFields, 
  roundToTwoDecimals,
  calculateFutureValueLumpsum
} from '@/lib/calculatorUtils';

/**
 * Lumpsum Calculator API
 * Calculates the future value of a one-time investment
 */
export async function POST(request, { params }) {
  try {
    const { code } = params;
    const requestBody = await request.json();

    // Validate request
    try {
      validateRequiredFields(requestBody, ['amount', 'years']);
    } catch (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    const { amount, years } = requestBody;
    const compoundsPerYear = 12; // Monthly compounding

    // Validate numeric inputs
    if (isNaN(amount) || amount <= 0 || isNaN(years) || years <= 0) {
      return NextResponse.json(
        { error: 'amount and years must be positive numbers' },
        { status: 400 }
      );
    }

    // Fetch fund data and get rate
    const fundData = await fetchFundData(code);
    const { rate, usedFallbackRate, rateSource } = getRateInfo(fundData, requestBody);
    
    // Calculate future value with monthly compounding
    const futureValue = calculateFutureValueLumpsum(
      parseFloat(amount),
      rate / 100, // Convert percentage to decimal
      parseFloat(years),
      compoundsPerYear
    );
    
    const invested = parseFloat(amount);
    const gain = futureValue - invested;
    const absoluteReturnPct = (gain / invested) * 100;

    // Prepare response
    const response = formatResponse(
      code,
      fundData.name,
      rate,
      usedFallbackRate,
      {
        amount: roundToTwoDecimals(amount),
        years,
        compoundsPerYear
      },
      {
        invested: roundToTwoDecimals(invested),
        value: roundToTwoDecimals(futureValue),
        gain: roundToTwoDecimals(gain),
        absoluteReturnPct: roundToTwoDecimals(absoluteReturnPct),
        rateSource
      }
    );

    return NextResponse.json(response);

  } catch (error) {
    console.error('Error in Lumpsum calculator:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}

export { POST };
