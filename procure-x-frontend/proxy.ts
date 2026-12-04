import { NextRequest, NextResponse } from "next/server";

const AUTH_PAGES = ["/login", "/signup", "/reset-password", "/change-password"];

function matches(pathname: string, paths: string[]) {
	return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function proxy(req: NextRequest) {
	const { pathname, search } = req.nextUrl;

	// This same-origin marker gates routes; AuthBootstrap verifies the session.
	const hasSession =
		req.cookies.has("access_token") || req.cookies.has("auth_session");

	if (hasSession && matches(pathname, AUTH_PAGES)) {
		return NextResponse.redirect(new URL("/dashboard", req.url));
	}

	if (!hasSession && !matches(pathname, AUTH_PAGES)) {
		const url = new URL("/login", req.url);
		url.searchParams.set("next", `${pathname}${search}`);
		return NextResponse.redirect(url);
	}

	return NextResponse.next();
}

export const config = {
	matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};