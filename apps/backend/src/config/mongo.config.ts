import { registerAs } from '@nestjs/config';

export default registerAs('mongo', () => {
  const uri = process.env.MONGO_URI;
  const dbName = process.env.MONGO_DB;

  return { uri, dbName };
});
