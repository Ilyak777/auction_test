import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserDocument = User & Document;

export enum UserRole {
  SUPERADMIN = 'SUPERADMIN',
  ADMIN = 'ADMIN',
  USER = 'USER',
}

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  BANNED = 'BANNED',
}

export enum TelegramStatus {
  OK = 'OK',
  BLOCKED = 'BLOCKED',
}

@Schema({ timestamps: true })
export class User {
  @Prop({ type: String, required: true, unique: true, index: true })
  tgId!: string;

  @Prop({ type: String })
  username?: string;

  @Prop({ type: String })
  firstName?: string;

  @Prop({ type: String })
  lastName?: string;

  @Prop({ type: String })
  photoUrl?: string;

  @Prop({ type: String, enum: UserRole, default: UserRole.USER, index: true })
  role!: UserRole;

  @Prop({ type: String, enum: UserStatus, default: UserStatus.ACTIVE, index: true })
  status!: UserStatus;

  @Prop({ type: String, enum: TelegramStatus, default: TelegramStatus.OK, index: true })
  tgStatus!: TelegramStatus;
}

export const UserSchema = SchemaFactory.createForClass(User);

UserSchema.index({ tgId: 1 }, { unique: true });
UserSchema.index({ role: 1 });
UserSchema.index({ status: 1 });
