import type { AuthResult, TokenPair } from '../auth.types.js';
import type { User } from '../entities/user.entity.js';

export function toAuthResult(user: User, tokens: TokenPair): AuthResult {
	return {
		...tokens,
		userId: user.id,
		email: user.email,
		name: user.name,
		role: user.role,
	};
}
