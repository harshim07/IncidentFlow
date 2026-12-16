const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(60000);

let app;
let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  process.env.MONGO_URI = uri;
  process.env.JWT_SECRET = 'test-secret';
  process.env.NODE_ENV = 'test';

  await mongoose.connect(uri);
  app = require('../server');
  await new Promise(resolve => setTimeout(resolve, 500));
});

afterEach(async () => {
  const User = require('../models/User');
  const Incident = require('../models/Incident');
  await User.deleteMany({});
  await Incident.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Incidents', () => {
  const ownerData = {
    name: 'Owner User',
    email: 'owner@example.com',
    password: 'password123',
  };

  const lowSeverityData = {
    title: 'Low severity incident',
    description: 'Low severity issue',
    affectedService: 'Email',
    severity: 'Low',
    status: 'Open',
  };

  let authToken;

  beforeEach(async () => {
    const ownerRes = await request(app).post('/api/auth/register').send({
      ...ownerData,
      role: 'admin',
    });
    authToken = ownerRes.body.token;
  });

  test('should create incident and view stats', async () => {
    await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send(lowSeverityData);

    const res = await request(app)
      .get('/api/incidents/stats')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('total', 1);
    expect(res.body).toHaveProperty('critical', 0);
    expect(res.body).toHaveProperty('open', 1);
  });

  test('should search incidents by title', async () => {
    await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send(lowSeverityData);
    await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ ...lowSeverityData, title: 'High priority issue' });

    const res = await request(app)
      .get('/api/incidents?title=High')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].title).toBe('High priority issue');
  });

  test('should not create incident without authentication', async () => {
    const res = await request(app).post('/api/incidents').send(lowSeverityData);
    expect(res.status).toBe(401);
  });

  test('should update incident status', async () => {
    const createRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send(lowSeverityData);

    const res = await request(app)
      .put(`/api/incidents/${createRes.body._id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'Resolved', resolutionNotes: 'Issue resolved' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('Resolved');
  });
});
