// apps/tenders-gateway/src/auth/dto/signup.dto.ts — add import + swap last decorator
import { IsEmail, IsString, MinLength } from 'class-validator';
import { Match } from '../decorators/match.decorator.js';

export class SignUpDto {
	@IsString() @MinLength(5) name!: string;
	@IsEmail() email!: string;
	@IsString() @MinLength(6) password!: string;
	@IsString()
	@Match('password', { message: 'Passwords do not match' })
	confirmPassword!: string;
}
