export const metadata = {
  title: "The Waterfall AI",
  description: "Agent-ready PRDs and task-gated execution",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
