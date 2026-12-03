import { IsEmail, IsString, MinLength } from "class-validator"

export class SignUpDto {
	@IsString()
	@MinLength(5)
	name!: string

	@IsEmail()
	email!: string 

	@IsString()
	@MinLength(6)
	password!: string 

	@IsString()
	@MinLength(6)
	confirmPassword!: string 
	
}
