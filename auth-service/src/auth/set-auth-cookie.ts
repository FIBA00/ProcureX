// backend/src/modules/auth/set-auth-cookie.ts
import type { Response } from 'express';

export function setAuthCookie(res: Response, accessToken: string) {
	res.cookie('access_token', accessToken, {
		httpOnly: true,
		secure: process.env.NODE_ENV === 'production',
		sameSite: 'lax',
		path: '/',
		maxAge: 15 * 60 * 1000,
	});
}

export function setRefreshCookie(res: Response, refreshToken: string) {
	res.cookie('refresh_token', refreshToken, {
		httpOnly: true,
		secure: process.env.NODE_ENV === 'production',
		sameSite: 'lax',
		path: '/api/v1/auth',
		maxAge: 7 * 24 * 60 * 60 * 1000,
	});
}

export function clearAuthCookies(res: Response) {
	res.clearCookie('access_token', { path: '/' });
	res.clearCookie('refresh_token', {
		path: '/api/v1/auth',
	});
}
