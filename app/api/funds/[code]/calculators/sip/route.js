import { NextResponse } from 'next/server';
import { 
  fetchFundData, 
  getRateInfo, 
  formatResponse, 
  validateRequiredFields, 
  roundToTwoDecimals,
  calculateFutureValueAnnuityDue
} from '@/lib/calculatorUtils';

/**
 * SIP Calculator API
 * Calculates the future value of a Systematic Investment Plan (SIP)
 * 
 * @param {Request} request - The incoming request
 * @param {Object} params - Route parameters
 * @param {string} params.code - The fund scheme code
 * @returns {Promise<NextResponse>} The API response
 */
export async function POST(request, { params }) {
  try {
    const { code } = params;
    const requestBody = await request.json();

    // Validate request
    try {
      validateRequiredFields(requestBody, ['monthlyAmount', 'years']);
    } catch (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    const { monthlyAmount, years, from } = requestBody;
    const months = Math.round(years * 12);

    // Validate numeric inputs
    if (isNaN(monthlyAmount) || monthlyAmount <= 0 || isNaN(years) || years <= 0) {
      return NextResponse.json(
        { error: 'monthlyAmount and years must be positive numbers' },
        { status: 400 }
      );
    }

    // Fetch fund data and get rate
    const fundData = await fetchFundData(code);
    const { rate, usedFallbackRate, rateSource } = getRateInfo(fundData, requestBody);
    
    // Convert annual rate to monthly and to decimal
    const monthlyRate = rate / 12 / 100;
    
    // Calculate future value of SIP (annuity due)
    const futureValue = calculateFutureValueAnnuityDue(
      parseFloat(monthlyAmount), 
      monthlyRate, 
      months
    );
    
    const totalInvested = monthlyAmount * months;
    const gain = futureValue - totalInvested;
    const absoluteReturnPct = (gain / totalInvested) * 100;

    // Prepare response
    const response = formatResponse(
      code,
      fundData.name,
      rate,
      usedFallbackRate,
      {
        monthlyAmount: roundToTwoDecimals(monthlyAmount),
        years,
        months,
        from: from || new Date().toISOString().split('T')[0]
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
    console.error('Error in SIP calculator:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}

export { POST };
