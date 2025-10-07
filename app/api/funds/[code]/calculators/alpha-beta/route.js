import { NextResponse } from 'next/server';
import { 
  fetchFundData, 
  getRateInfo, 
  formatResponse, 
  validateRequiredFields, 
  roundToTwoDecimals
} from '@/lib/calculatorUtils';

/**
 * Alpha-Beta Calculator API
 * Calculates alpha, beta, and Sharpe ratio for a fund compared to a benchmark
 */
export async function POST(request, { params }) {
  try {
    const { code } = params;
    const requestBody = await request.json();

    // Check if we have the required data in the request body
    const hasReturnsData = Array.isArray(requestBody.fundReturns) && 
                         Array.isArray(requestBody.benchmarkReturns) &&
                         requestBody.fundReturns.length > 0 &&
                         requestBody.fundReturns.length === requestBody.benchmarkReturns.length;

    // If we don't have returns data, try to fetch them
    let fundReturns = [];
    let benchmarkReturns = [];
    let riskFreeRate = 0.06; // Default risk-free rate (6% annual)
    
    if (hasReturnsData) {
      // Use provided returns data
      fundReturns = requestBody.fundReturns;
      benchmarkReturns = requestBody.benchmarkReturns;
      riskFreeRate = parseFloat(requestBody.riskFreeRate) || riskFreeRate;
    } else {
      // Try to fetch historical data (placeholder - implement based on your data source)
      // This is a simplified example - you'll need to implement fetchHistoricalReturns
      try {
        const historicalData = await fetchHistoricalReturns(code, requestBody.benchmark);
        fundReturns = historicalData.fundReturns;
        benchmarkReturns = historicalData.benchmarkReturns;
        riskFreeRate = historicalData.riskFreeRate || riskFreeRate;
      } catch (error) {
        console.error('Error fetching historical returns:', error);
        return NextResponse.json(
          { 
            error: 'Historical returns data not provided and could not be fetched',
            details: 'Please provide fundReturns and benchmarkReturns arrays in the request body'
          },
          { status: 400 }
        );
      }
    }

    // Validate returns data
    if (fundReturns.length < 2 || benchmarkReturns.length < 2 || 
        fundReturns.length !== benchmarkReturns.length) {
      return NextResponse.json(
        { 
          error: 'Invalid returns data',
          details: 'Both fundReturns and benchmarkReturns must be arrays of the same length with at least 2 data points'
        },
        { status: 400 }
      );
    }

    // Calculate returns statistics
    const n = fundReturns.length;
    
    // Calculate means
    const fundMean = fundReturns.reduce((sum, r) => sum + r, 0) / n;
    const benchmarkMean = benchmarkReturns.reduce((sum, r) => sum + r, 0) / n;
    
    // Calculate variance and covariance
    let varianceBenchmark = 0;
    let covariance = 0;
    
    for (let i = 0; i < n; i++) {
      const fundDiff = fundReturns[i] - fundMean;
      const benchDiff = benchmarkReturns[i] - benchmarkMean;
      
      varianceBenchmark += benchDiff * benchDiff;
      covariance += fundDiff * benchDiff;
    }
    
    varianceBenchmark /= (n - 1);
    covariance /= (n - 1);
    
    // Calculate beta (covariance / variance of benchmark)
    const beta = varianceBenchmark !== 0 ? covariance / varianceBenchmark : 0;
    
    // Calculate alpha (mean fund return - [riskFreeRate + beta * (benchmark mean return - riskFreeRate)])
    const alpha = fundMean - (riskFreeRate/12 + beta * (benchmarkMean - riskFreeRate/12));
    
    // Annualize alpha (assuming monthly returns)
    const annualizedAlpha = alpha * 12;
    
    // Calculate Sharpe ratio (excess return / standard deviation of excess return)
    const excessReturns = fundReturns.map(r => r - riskFreeRate/12);
    const excessReturnMean = excessReturns.reduce((sum, r) => sum + r, 0) / n;
    const excessReturnVariance = excessReturns.reduce((sum, r) => sum + Math.pow(r - excessReturnMean, 2), 0) / (n - 1);
    const excessReturnStdDev = Math.sqrt(excessReturnVariance);
    const sharpeRatio = excessReturnStdDev !== 0 ? (excessReturnMean / excessReturnStdDev) * Math.sqrt(12) : 0;
    
    // Fetch fund data for response (we only need the name here)
    const fundData = await fetchFundData(code);
    
    // Prepare response
    const response = formatResponse(
      code,
      fundData.name,
      null, // No rate used for alpha-beta
      false,
      {
        dataPoints: n,
        riskFreeRate: roundToTwoDecimals(riskFreeRate * 100) + '%',
        benchmark: requestBody.benchmark || 'NIFTY 50' // Default benchmark
      },
      {
        alpha: roundToTwoDecimals(annualizedAlpha * 100) + '%',
        beta: roundToTwoDecimals(beta, 4),
        sharpeRatio: roundToTwoDecimals(sharpeRatio, 4),
        fundAnnualizedReturn: roundToTwoDecimals(fundMean * 12 * 100) + '%',
        benchmarkAnnualizedReturn: roundToTwoDecimals(benchmarkMean * 12 * 100) + '%',
        dataSource: hasReturnsData ? 'provided' : 'fetched'
      }
    );

    return NextResponse.json(response);

  } catch (error) {
    console.error('Error in Alpha-Beta calculator:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error', 
        details: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      },
      { status: 500 }
    );
  }
}

/**
 * Placeholder function to fetch historical returns
 * Implement this based on your data source
 */
async function fetchHistoricalReturns(fundCode, benchmark = 'NIFTY 50') {
  // This is a placeholder implementation
  // Replace with actual implementation that fetches historical NAV data
  // and calculates returns
  
  // Example implementation might look like:
  // const fundNavs = await fetchFundNavs(fundCode);
  // const benchmarkNavs = await fetchBenchmarkNavs(benchmark);
  // const fundReturns = calculateMonthlyReturns(fundNavs);
  // const benchmarkReturns = calculateMonthlyReturns(benchmarkNavs);
  
  // For now, return sample data
  return {
    fundReturns: Array(36).fill(0).map(() => (Math.random() * 0.1 - 0.02)), // Random returns around -2% to +8%
    benchmarkReturns: Array(36).fill(0).map(() => (Math.random() * 0.08 - 0.01)), // Random returns around -1% to +7%
    riskFreeRate: 0.06 // 6% annual risk-free rate
  };
}

export { POST };
