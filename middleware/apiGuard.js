const { ApiKey, Usage, Wallet } = require('../models/models');

const apiGuard = async (req, res, next) => {
  const keyString = req.headers['x-api-key'];
  if (!keyString) return res.status(401).json({ error: 'Missing x-api-key' });

  try {
    const apiKey = await ApiKey.findOne({ key: keyString });
    if (!apiKey) return res.status(403).json({ error: 'Invalid API Key' });
    const wallet = await Wallet.findOne({ clerkUserId: apiKey.clerkUserId });

    if (!wallet || wallet.balance < 50) {
      return res.status(402).json({ 
        error: 'Insufficient credits. Please top up your account.',
        currentBalance: wallet ? wallet.balance : 0
      });
    }
    wallet.balance -= 50;
    await wallet.save();

    await Usage.create({
      clerkUserId: apiKey.clerkUserId,
      endpoint: req.originalUrl,
      cost: 50
    });

    req.apiKeyData = apiKey; 
    next();
  } catch (error) {
    console.error("Gateway Error:", error);
    res.status(500).json({ error: 'Gateway Error' });
  }
};

module.exports = apiGuard;