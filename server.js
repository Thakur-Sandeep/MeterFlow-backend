require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const crypto = require('crypto');
const { ClerkExpressRequireAuth } = require('@clerk/clerk-sdk-node');
const { ApiKey, CustomApi, Usage, Wallet } = require('./models/models');
const apiGuard = require('./middleware/apiGuard');

const app = express();
app.use(cors());
app.use(express.json());

mongoose.connect(process.env.MONGODB_URI).then(() => console.log('MongoDB Connected'));

// Generate API Key
app.post('/dashboard/generate-key', ClerkExpressRequireAuth(), async (req, res) => {
  try {
    const clerkUserId = req.auth.userId; 
    const rawKey = crypto.randomBytes(32).toString('hex');
    
    await ApiKey.create({ key: rawKey, clerkUserId });
    res.json({ key: rawKey });
  } catch (error) {
    console.error("ERROR IN GENERATE KEY:", error);
    res.status(500).json({ error: 'Failed to generate key', details: error.message });
  }
});

// Build a Custom API
app.post('/dashboard/create-api', ClerkExpressRequireAuth(), async (req, res) => {
  try {
    const clerkUserId = req.auth.userId;
    const { routePath, method, responsePayload } = req.body;

    const newApi = await CustomApi.create({
      clerkUserId, routePath, method, responsePayload
    });
    res.json({ message: 'API Created', api: newApi });
  } catch (error) {
    console.error("ERROR IN CREATE API:", error);
    res.status(500).json({ error: 'Failed to create API', details: error.message });
  }
});

// Get API Lists
app.get('/dashboard/my-apis', ClerkExpressRequireAuth(), async (req, res) => {
  try {
    const clerkUserId = req.auth.userId;
    const apis = await CustomApi.find({ clerkUserId }).sort({ createdAt: -1 });
    res.json(apis);
  } catch (error) {
    console.error("ERROR FETCHING APIS:", error);
    res.status(500).json({ error: 'Failed to fetch APIs' });
  }
});

// Delete a API
app.delete('/dashboard/delete-api/:id', ClerkExpressRequireAuth(), async (req, res) => {
  try {
    const clerkUserId = req.auth.userId;
    const apiId = req.params.id;

    const deletedApi = await CustomApi.findOneAndDelete({
      _id: apiId,
      clerkUserId: clerkUserId
    });

    if (!deletedApi) {
      return res.status(404).json({ error: 'Endpoint not found or unauthorized' });
    }

    res.json({ message: 'Endpoint deleted successfully' });
  } catch (error) {
    console.error("ERROR DELETING API:", error);
    res.status(500).json({ error: 'Failed to delete endpoint' });
  }
});


app.get('/dashboard/wallet', ClerkExpressRequireAuth(), async (req, res) => {
  try {
    const clerkUserId = req.auth.userId;
    const wallet = await Wallet.findOneAndUpdate(
      { clerkUserId },
      { $setOnInsert: { clerkUserId, balance: 1000 } },
      { upsert: true, new: true }
    );

    const stats = await Usage.aggregate([
      { $match: { clerkUserId } },
      { $group: { _id: null, requests: { $sum: 1 } } }
    ]);
    
    res.json({ 
      balance: wallet.balance, 
      requests: stats[0] ? stats[0].requests : 0 
    });
  } catch (error) {
    console.error("ERROR FETCHING WALLET:", error);
    res.status(500).json({ error: 'Failed to fetch wallet' });
  }
});

// Buy More Credits
app.post('/dashboard/buy-credits', ClerkExpressRequireAuth(), async (req, res) => {
  try {
    const clerkUserId = req.auth.userId;
    const { amountToAdd } = req.body;

    const wallet = await Wallet.findOneAndUpdate(
      { clerkUserId },
      { $inc: { balance: amountToAdd } }, 
      { new: true }
    );

    res.json({ newBalance: wallet.balance });
  } catch (error) {
    res.status(500).json({ error: 'Failed to top up' });
  }
});

// END-USER 
app.use('/hosted', apiGuard, async (req, res) => {
  const requestedPath = req.path.replace(/^\//, ''); 
  const requestedMethod = req.method;
  const ownerId = req.apiKeyData.clerkUserId;

  try {
    const endpointConfig = await CustomApi.findOne({
      clerkUserId: ownerId,
      routePath: requestedPath,
      method: requestedMethod
    });

    if (!endpointConfig) {
      return res.status(404).json({ error: `No ${requestedMethod} endpoint found at /${requestedPath}` });
    }

    res.status(200).json(endpointConfig.responsePayload);
  } catch (error) {
    console.error("Gateway Error:", error);
    res.status(500).json({ error: 'API Execution Failed' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));