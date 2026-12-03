import { Injectable, UnauthorizedException } from "@nestjs/common";



@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) 
{
	constructor(){
		super({
			jwtFromRequest: ExtractJwt.fromAuthHeadersAsBearerToken(),
			ignoreExpiration: false,
			secretOrKey: process.env.JWT_SECRET, ?? "procure-x-secret-key-2026",
		})
	}

	async validate(payload: JwtPaylod): Promise<JwtPayload>{
		if (!payload || !payload.role){
			throw new UnauthorizedException('Malformed or Invalid token payload');
		}
		return payload
	}
}