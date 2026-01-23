import { Injectable } from '@nestjs/common';
import { User, UserDocument, UserRole, UserStatus } from './user.schema';
import { UserRepository } from './user.repository';
import { UserInventoryRepository } from './user-inventory.repository';
import { Types } from 'mongoose';

@Injectable()
export class UsersService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly inventoryRepo: UserInventoryRepository,
  ) {}

  async upsertByTelegram(data: {
    tgId: string;
    username?: string;
    firstName?: string;
    lastName?: string;
    photoUrl?: string;
  }): Promise<UserDocument> {
    return this.userRepository.upsertByTelegram(data);
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userRepository.findById(id);
  }

  async findByTelegramId(tgId: string): Promise<UserDocument | null> {
    return this.userRepository.findByTelegramId(tgId);
  }

  isBanned(user: User): boolean {
    return user.status === UserStatus.BANNED;
  }

  isAdmin(user: User): boolean {
    return user.role === UserRole.ADMIN || user.role === UserRole.SUPERADMIN;
  }

  fetchTelegramChunk(afterId?: string, limit = 1000) {
    return this.userRepository.fetchTelegramChunk(afterId, limit);
  }

  markTelegramBlocked(tgId: string) {
    return this.userRepository.markTelegramBlocked(tgId);
  }

  findManyByIds(ids: string[]) {
    return this.userRepository.findManyByIds(ids);
  }

  getInventory(userId: Types.ObjectId, limit = 50) {
    return this.inventoryRepo.findByUser(userId, limit);
  }
}
