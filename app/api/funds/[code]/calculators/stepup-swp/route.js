import { NextResponse } from 'next/server';
import { 
  fetchFundData, 
  getRateInfo, 
  formatResponse, 
  validateRequiredFields, 
  roundToTwoDecimals
} from '@/lib/calculatorUtils';

/**
 * Step-up SWP Calculator API
 * Calculates the future value of an investment with systematic withdrawals that increase annually
 */
export async function POST(request, { params }) {
  try {
    const { code } = params;
    const requestBody = await request.json();

    // Validate request
    try {
      validateRequiredFields(requestBody, ['initialAmount', 'initialMonthlyWithdrawal', 'stepUpPct', 'years']);
    } catch (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    const { initialAmount, initialMonthlyWithdrawal, stepUpPct, years } = requestBody;

    // Validate numeric inputs
    if (isNaN(initialAmount) || initialAmount <= 0 || 
        isNaN(initialMonthlyWithdrawal) || initialMonthlyWithdrawal <= 0 || 
        isNaN(stepUpPct) || stepUpPct < 0 || 
        isNaN(years) || years <= 0) {
      return NextResponse.json(
        { error: 'initialAmount, initialMonthlyWithdrawal, stepUpPct, and years must be positive numbers' },
        { status: 400 }
      );
    }

    // Fetch fund data and get rate
    const fundData = await fetchFundData(code);
    const { rate, usedFallbackRate, rateSource } = getRateInfo(fundData, requestBody);
    
    // Convert annual rate to monthly and to decimal
    const monthlyRate = rate / 12 / 100;
    const stepUpFactor = 1 + (stepUpPct / 100);
    const months = years * 12;
    
    let remainingAmount = parseFloat(initialAmount);
    let currentMonthlyWithdrawal = parseFloat(initialMonthlyWithdrawal);
    let totalWithdrawn = 0;
    let monthsToExhaustion = 0;
    let exhausted = false;
    let currentYear = 1;
    
    // Simulate month by month
    for (let month = 1; month <= months; month++) {
      if (remainingAmount <= 0) {
        exhausted = true;
        break;
      }
      
      // Apply monthly return
      remainingAmount *= (1 + monthlyRate);
      
      // Check if we need to increase withdrawal amount (at the end of each year)
      if (month % 12 === 0 && month < months) {
        currentMonthlyWithdrawal *= stepUpFactor;
        currentYear++;
      }
      
      // Withdraw at the end of the month
      if (remainingAmount > currentMonthlyWithdrawal) {
        remainingAmount -= currentMonthlyWithdrawal;
        totalWithdrawn += currentMonthlyWithdrawal;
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
    
    // If not exhausted after all months
    if (!exhausted) {
      monthsToExhaustion = months;
    }
    
    const yearsToExhaustion = monthsToExhaustion / 12;
    const finalMonthlyWithdrawal = currentMonthlyWithdrawal;
    
    // Prepare response
    const response = formatResponse(
      code,
      fundData.name,
      rate,
      usedFallbackRate,
      {
        initialAmount: roundToTwoDecimals(initialAmount),
        initialMonthlyWithdrawal: roundToTwoDecimals(initialMonthlyWithdrawal),
        stepUpPct: roundToTwoDecimals(stepUpPct),
        years,
        months,
        finalMonthlyWithdrawal: roundToTwoDecimals(finalMonthlyWithdrawal)
      },
      {
        totalWithdrawn: roundToTwoDecimals(totalWithdrawn),
        remainingValue: roundToTwoDecimals(remainingAmount),
        isExhausted: exhausted,
        monthsToExhaustion,
        yearsToExhaustion: roundToTwoDecimals(yearsToExhaustion, 1),
        rateSource
      }
    );

    return NextResponse.json(response);

  } catch (error) {
    console.error('Error in Step-up SWP calculator:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}

export { POST };
