import { AuthBootstrap } from "@/components/auth/auth-bootstrap";
import { Suspense, type ReactNode } from "react";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppHeader } from "@/components/app-header";
import { NotificationListener } from "@/components/notifications/notification-listener";

// These pages are client-rendered behind a session check, so they cannot
// produce the static shell instant navigation expects. Opt the workspace out
// of the dev-time validation instead of flagging every page.
export const instant = false;

export default function AppLayout({ children }: { children: ReactNode }) {
	return (
		<AuthBootstrap>
			<TooltipProvider>
				<NotificationListener />
				<SidebarProvider>
					<AppSidebar />

					<SidebarInset>
						<AppHeader />
						<main className="flex min-w-0 flex-1 flex-col p-3 sm:p-4 lg:p-5">
							<Suspense
								fallback={
									<p className="p-6 text-sm text-muted-foreground">
										Loading page...
									</p>
								}
							>
								{children}
							</Suspense>
						</main>
					</SidebarInset>
				</SidebarProvider>
			</TooltipProvider>
		</AuthBootstrap>
	);
}
