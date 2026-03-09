import dotenv from 'dotenv';
import app from './app';
import connectDB from './config/db';

dotenv.config();

const PORT = process.env.PORT || 4000;

const start = async (): Promise<void> => {
  await connectDB();

  app.listen(PORT, () => {
    process.stdout.write(`OpsDash API listening on port ${PORT}\n`);
  });
};

void start();
