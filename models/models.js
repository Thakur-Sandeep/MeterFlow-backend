const mongoose = require('mongoose');

const ApiKeySchema = new mongoose.Schema({
  key: { type: String, unique: true, required: true },
  clerkUserId: { type: String, required: true }, 
  rateLimit: { type: Number, default: 5 },
});

const CustomApiSchema = new mongoose.Schema({
  clerkUserId: { type: String, required: true },
  routePath: { type: String, required: true },
  method: { type: String, enum: ['GET', 'POST'], default: 'GET' },
  responsePayload: { type: mongoose.Schema.Types.Mixed, required: true },
});

const UsageSchema = new mongoose.Schema({
  clerkUserId: { type: String, required: true },
  endpoint: String,
  cost: Number,
  timestamp: { type: Date, default: Date.now }
});

const WalletSchema = new mongoose.Schema({
  clerkUserId: { type: String, unique: true, required: true },
  balance: { type: Number, default: 1000 }
});


module.exports = {
  ApiKey: mongoose.model('ApiKey', ApiKeySchema),
  CustomApi: mongoose.model('CustomApi', CustomApiSchema),
  Usage: mongoose.model('Usage', UsageSchema),
  Wallet: mongoose.model('Wallet', WalletSchema)
};