import { NextResponse } from 'next/server';
import { 
  fetchFundData, 
  getRateInfo, 
  formatResponse, 
  validateRequiredFields, 
  roundToTwoDecimals
} from '@/lib/calculatorUtils';

/**
 * SWP Calculator API
 * Calculates the future value of an investment with systematic withdrawals
 */
export async function POST(request, { params }) {
  try {
    const { code } = params;
    const requestBody = await request.json();

    // Validate request
    try {
      validateRequiredFields(requestBody, ['initialAmount', 'monthlyWithdrawal', 'years']);
    } catch (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    const { initialAmount, monthlyWithdrawal, years } = requestBody;

    // Validate numeric inputs
    if (isNaN(initialAmount) || initialAmount <= 0 || 
        isNaN(monthlyWithdrawal) || monthlyWithdrawal <= 0 || 
        isNaN(years) || years <= 0) {
      return NextResponse.json(
        { error: 'initialAmount, monthlyWithdrawal, and years must be positive numbers' },
        { status: 400 }
      );
    }

    // Fetch fund data and get rate
    const fundData = await fetchFundData(code);
    const { rate, usedFallbackRate, rateSource } = getRateInfo(fundData, requestBody);
    
    // Convert annual rate to monthly and to decimal
    const monthlyRate = rate / 12 / 100;
    const months = years * 12;
    
    let remainingAmount = parseFloat(initialAmount);
    let totalWithdrawn = 0;
    let monthsToExhaustion = 0;
    let exhausted = false;
    
    // Simulate month by month
    for (let month = 1; month <= months; month++) {
      if (remainingAmount <= 0) {
        exhausted = true;
        break;
      }
      
      // Apply monthly return
      remainingAmount *= (1 + monthlyRate);
      
      // Withdraw at the end of the month
      if (remainingAmount > monthlyWithdrawal) {
        remainingAmount -= monthlyWithdrawal;
        totalWithdrawn += monthlyWithdrawal;
        monthsToExhaustion++;
      } else {
        // Withdraw remaining amount
        totalWithdrawn += remainingAmount;
        remainingAmount = 0;
        exhausted = true;
        monthsToExhaustion = month;
        break;
      }
    }
    
    // If not exhausted after all months, calculate the final value
    if (!exhausted) {
      monthsToExhaustion = months;
    }
    
    const yearsToExhaustion = monthsToExhaustion / 12;
    
    // Prepare response
    const response = formatResponse(
      code,
      fundData.name,
      rate,
      usedFallbackRate,
      {
        initialAmount: roundToTwoDecimals(initialAmount),
        monthlyWithdrawal: roundToTwoDecimals(monthlyWithdrawal),
        years,
        months
      },
      {
        totalWithdrawn: roundToTwoDecimals(totalWithdrawn),
        remainingValue: roundToTwoDecimals(remainingAmount),
        isExhausted: exhausted,
        monthsToExhaustion,
        yearsToExhaustion: roundToTwoDecimals(yearsToExhaustion),
        rateSource
      }
    );

    return NextResponse.json(response);

  } catch (error) {
    console.error('Error in SWP calculator:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}

export { POST };
