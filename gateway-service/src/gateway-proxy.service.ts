import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

interface UpstreamRoute {
	path: string;
	url: string;
}

@Injectable()
export class GatewayProxyService {
	constructor(private readonly config: ConfigService) {}

	handles(path: string): boolean {
		return this.routes().some((route) => this.matches(path, route.path));
	}

	async forward(request: Request, response: Response): Promise<void> {
		const route = this.routes().find((candidate) =>
			this.matches(request.path, candidate.path),
		);
		if (!route) {
			throw new Error(`No upstream service for ${request.path}`);
		}

		const headers = new Headers();
		for (const [name, value] of Object.entries(request.headers)) {
			if (
				value === undefined ||
				['connection', 'content-length', 'host', 'transfer-encoding'].includes(
					name,
				)
			) {
				continue;
			}
			headers.set(name, Array.isArray(value) ? value.join(', ') : value);
		}

		const body =
			request.method === 'GET' || request.method === 'HEAD'
				? undefined
				: request.body === undefined
					? undefined
					: typeof request.body === 'string'
						? request.body
						: JSON.stringify(request.body);

		const upstreamUrl = new URL(
			request.originalUrl,
			`${route.url.replace(/\/+$/, '')}/`,
		);
		const upstream = await fetch(upstreamUrl, {
			method: request.method,
			headers,
			body,
			redirect: 'manual',
		});

		response.status(upstream.status);
		upstream.headers.forEach((value, name) => {
			if (
				!['connection', 'content-length', 'keep-alive', 'transfer-encoding'].includes(
					name,
				) &&
				name !== 'set-cookie'
			) {
				response.setHeader(name, value);
			}
		});
		const cookies = upstream.headers.getSetCookie();
		if (cookies.length > 0) {
			response.setHeader('set-cookie', cookies);
		}

		if (upstream.body) {
			await pipeline(
				Readable.fromWeb(upstream.body),
				response,
			);
		} else {
			response.end();
		}
	}

	private routes(): UpstreamRoute[] {
		return [
			{
				path: '/api/v1/auth',
				url: this.config.get('AUTH_SERVICE_URL', 'http://localhost:3001'),
			},
			{
				path: '/api/v1/tenders',
				url: this.config.get(
					'TENDERS_SERVICE_URL',
					'http://localhost:3003',
				),
			},
			{
				path: '/api/v1/vendors',
				url: this.config.get(
					'TENDERS_SERVICE_URL',
					'http://localhost:3003',
				),
			},
			{
				path: '/api/v1/notifications',
				url: this.config.get(
					'NOTIFICATION_SERVICE_URL',
					'http://localhost:3004',
				),
			},
		];
	}

	private matches(path: string, prefix: string): boolean {
		return path === prefix || path.startsWith(`${prefix}/`);
	}
}
