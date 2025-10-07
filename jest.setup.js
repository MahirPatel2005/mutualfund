// Optional: configure or set up a testing framework before each test.
// If you delete this file, remove `setupFilesAfterEnv` from `jest.config.js`

// Learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// Mock fetch globally
// global.fetch = jest.fn();

// Mock environment variables
process.env.NODE_ENV = 'test';

// Mock Next.js specific functions
jest.mock('next/server', () => ({
  NextResponse: {
    json: (data, options) => ({
      json: () => Promise.resolve(data),
      status: options?.status || 200,
      ...options,
    }),
  },
}));
