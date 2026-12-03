import { NextRequest, NextResponse } from "next/server";

const AUTH_PAGES = ["/login", "/signup", "/reset-password", "/change-password"];
// Add paths here to bypass proxy auth checks during development.
const TESTING_AUTH_EXEMPT_PAGES: string[] = ["/tenders", "/analytics", "/vendors", "/bids", "/bids/submit", "/dashboard", "/profile"];

function matches(pathname: string, paths: string[]) {
	return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function proxy(req: NextRequest) {
	const { pathname } = req.nextUrl;
	if (
		process.env.NODE_ENV === "development" &&
		matches(pathname, TESTING_AUTH_EXEMPT_PAGES)
	) {
		return NextResponse.next();
	}

	// This same-origin marker gates routes; AuthBootstrap verifies the session.
	const hasSession =
		req.cookies.has("access_token") || req.cookies.has("auth_session");

	if (hasSession && matches(pathname, AUTH_PAGES)) {
		return NextResponse.redirect(new URL("/dashboard", req.url));
	}

	if (!hasSession && !matches(pathname, AUTH_PAGES)) {
		const url = new URL("/login", req.url);
		url.searchParams.set("next", pathname);
		return NextResponse.redirect(url);
	}

	return NextResponse.next();
}

export const config = {
	matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};