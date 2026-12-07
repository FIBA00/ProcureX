import {
	Body,
	Controller,
	Delete,
	Get,
	HttpCode,
	Param,
	Patch,
	Post,
	Req,
	Res,
	UseGuards,
	ForbiddenException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthenticationService } from './application/authentication.service.js';
import { SessionService } from './application/session.service.js';
import { UserAccountService } from './application/user-account.service.js';
import { SignUpDto } from './dto/signup.dto.js';
import { UpdateAuthDto } from './dto/update-auth.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { JwtPayload } from './auth.types.js';
import {
	clearAuthCookies,
	setAuthCookie,
	setRefreshCookie,
} from './set-auth-cookie.js';

@Controller({ path: 'auth', version: '1' })
@UseGuards(JwtAuthGuard)
export class AuthController {
	constructor(
		private readonly authentication: AuthenticationService,
		private readonly sessions: SessionService,
		private readonly users: UserAccountService,
	) {}

	@Public()
	@Post('signup')
	@HttpCode(201)
	async signup(
		@Body() dto: SignUpDto,
		@Res({ passthrough: true }) res: Response,
	) {
		const { accessToken, refreshToken, userId, email, name, role } =
			await this.authentication.signup(dto);
		setAuthCookie(res, accessToken);
		setRefreshCookie(res, refreshToken);
		return { accessToken, user: { userId, email, name, role } };
	}

	@Public()
	@Post('login')
	@HttpCode(200)
	async login(
		@Body() dto: LoginDto,
		@Res({ passthrough: true }) res: Response,
	) {
		const { accessToken, refreshToken, userId, email, name, role } =
			await this.authentication.login(dto.email, dto.password);
		setAuthCookie(res, accessToken);
		setRefreshCookie(res, refreshToken);
		return { accessToken, user: { userId, email, name, role } };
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
			email,
			name,
			role,
		} = await this.sessions.refresh(refreshToken);
		setAuthCookie(res, accessToken);
		setRefreshCookie(res, nextRefreshToken);
		return { accessToken, user: { userId, email, name, role } };
	}

	@Public()
	@Post('logout')
	@HttpCode(204)
	async logout(
		@Req() req: Request,
		@Res({ passthrough: true }) res: Response,
	) {
		const refreshToken = req.cookies?.refresh_token as string | undefined;
		await this.sessions.logout(refreshToken);
		clearAuthCookies(res);
		return { message: 'Logged out successfully' };
	}

	@Get('me')
	@HttpCode(200)
	async me(@CurrentUser() user: JwtPayload) {
		return {
			message: 'User retrieved successfully',
			user: await this.users.getProfile(user?.sub),
		};
	}

	@Patch(':id')
	updateProfile(
		@Param('id') id: string,
		@Body() updateAuthDto: UpdateAuthDto,
		@CurrentUser() user: JwtPayload,
	) {
		if (user.sub !== id) {
			throw new ForbiddenException(
				'You are not authorized to update this profile.',
			);
		}
		return this.users.updateProfile(id, updateAuthDto);
	}

	@Delete(':id')
	deleteAccount(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
		if (user.sub !== id) {
			throw new ForbiddenException(
				'You are not authorized to delete this account.',
			);
		}
		return this.users.deleteAccount(id);
	}
}
