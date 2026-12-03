import {
	Controller,
	Get,
	Post,
	Body,
	Patch,
	Param,
	Delete,
	Res,
	HttpCode,
	Req,
	UseGuards,
	ForbiddenException,
} from '@nestjs/common';
import type { Response } from 'express';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';
import { SignUpDto } from './dto/signup.dto.js';
import { UpdateAuthDto } from './dto/update-auth.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';

import {
	clearAuthCookies,
	setAuthCookie,
	setRefreshCookie,
} from './set-auth-cookie.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

@Controller({ path: 'auth', version: '1' })
@UseGuards(JwtAuthGuard)
export class AuthController {
	constructor(private readonly auth: AuthService) {}

	@Public()
	@Post('signup')
	@HttpCode(201)
	async signup(
		@Body() dto: SignUpDto,
		@Res({ passthrough: true }) res: Response,
	) {
		const { accessToken, refreshToken, userId, role } =
			await this.auth.signup(dto);
		setAuthCookie(res, accessToken);
		setRefreshCookie(res, refreshToken);
		return { accessToken, user: { userId, role } };
	}

	/** @description Logs in a user with the given email and password.
	 * @param dto The login credentials.
	 * @returns A promise that resolves to the user's access token, user ID, and role.
	 */
	@Public()
	@Post('login')
	@HttpCode(200)
	async login(
		@Body() dto: LoginDto,
		@Res({ passthrough: true }) res: Response,
	) {
		const { accessToken, refreshToken, userId, role } =
			await this.auth.login(dto.email, dto.password);
		setAuthCookie(res, accessToken);
		setRefreshCookie(res, refreshToken);
		return { accessToken, user: { userId, role } };
	}

	@Public()
	@Post('refresh')
	@HttpCode(200)
	async refresh(
		@Req() req: Request,
		@Res({ passthrough: true }) res: Response,
	) {
		const refreshToken = req.cookies?.refresh_token as string | undefined;
		const {
			accessToken,
			refreshToken: nextRefreshToken,
			userId,
			role,
		} = await this.auth.refresh(refreshToken);
		setAuthCookie(res, accessToken);
		setRefreshCookie(res, nextRefreshToken);
		return { accessToken, user: { userId, role } };
	}

	@Public()
	@Post('logout')
	@HttpCode(204)
	async logout(
		@Req() req: Request,
		@Res({ passthrough: true }) res: Response,
	) {
		const refreshToken = req.cookies?.refresh_token as string | undefined;
		await this.auth.logout(refreshToken);
		clearAuthCookies(res);
		return { message: 'Logged out successfully' };
	}

	@Get('me')
	@HttpCode(200)
	me(@CurrentUser() user: { userId: number; role: string }) {
		return { message: 'User retrieved successfully', user: user };
	}

	@Patch(':id')
	updateProfile(
		@Param('id') id: string,
		@Body() updateAuthDto: UpdateAuthDto,
		@CurrentUser() user: { userId: number; role: string },
	) {
		if (user.userId !== parseInt(id)) {
			throw new ForbiddenException(
				'You are not authorized to update this profile.',
			);
		}
		return this.auth.updateProfile(id, updateAuthDto);
	}

	@Delete(':id')
	deleteAccount(
		@Param('id') id: string,
		@CurrentUser() user: { userId: number; role: string },
	) {
		if (user.userId !== parseInt(id)) {
			throw new ForbiddenException(
				'You are not authorized to delete this account.',
			);
		}
		return this.auth.deleteAccount(id);
	}
}
