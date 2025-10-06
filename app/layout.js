export const metadata = {
  title: "Mutual Fund Explorer",
  description: "Browse and analyze mutual funds with rolling returns, charts, and more.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900">
        {children}
      </body>
    </html>
  );
}
