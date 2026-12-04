import type { Metadata } from "next";

import { Suspense } from "react";

import { Toaster } from "@/components/ui/sonner";
import { StoreProvider } from "@/store/providers";
import { FullScreenLoader } from "@/components/FullScreenLoader";

import "./globals.css";

export const metadata: Metadata = {
	title: "ProcureX",
	description: "Procurement workspace for tenders, bids, and vendors.",
};

export default function RootLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<html lang="en">
			<body className="min-h-screen bg-background text-foreground antialiased">
				<Suspense
					fallback={<FullScreenLoader label="Starting up..." />}
				>
					<StoreProvider>{children}</StoreProvider>

					<Toaster richColors position="top-right" />
				</Suspense>
			</body>
		</html>
	);
}
