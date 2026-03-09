import mongoose from 'mongoose';

const connectDB = async (): Promise<void> => {
  const mongoUri =
    process.env.MONGODB_URI || 'mongodb://localhost:27017/opsdash';

  try {
    await mongoose.connect(mongoUri, {
      // useNewUrlParser, useUnifiedTopology no longer needed in Mongoose 8
    });
    process.stdout.write('MongoDB connected\n');
  } catch (err) {
    const error = err as Error;
    console.error('MongoDB connection error:', error.message);
    process.exit(1);
  }
};

export default connectDB;
