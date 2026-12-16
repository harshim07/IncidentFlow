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

  // Import app after setting env
  app = require('../server');

  // Wait a bit for server to initialize
  await new Promise(resolve => setTimeout(resolve, 500));
});

afterEach(async () => {
  const User = require('../models/User');
  const Incident = require('../models/Incident');
  await User.deleteMany({});
  await Incident.deleteMany({});
});

afterAll(async () => {
  if (app) {
    // Close the http server if exists
  }
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Authentication', () => {
  const userData = {
    name: 'Test User',
    email: 'test@example.com',
    password: 'password123',
  };

  test('should register a new user', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(userData);
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user).toHaveProperty('id');
    expect(res.body.user).toHaveProperty('email');
    expect(res.body.user.role).toBe('user');
    expect(res.body.user).not.toHaveProperty('password');
  });

  test('should not register duplicate email', async () => {
    await request(app).post('/api/auth/register').send(userData);
    const res = await request(app)
      .post('/api/auth/register')
      .send(userData);
    expect(res.status).toBe(409);
    expect(res.body.message).toContain('Email already registered');
  });

  test('should register the selected team lead role', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...userData, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('admin');
  });

  test('should not register with missing fields', async () => {
    const res = await request(app).post('/api/auth/register').send({});
    expect(res.status).toBe(400);
  });

  test('should login with valid credentials', async () => {
    await request(app).post('/api/auth/register').send(userData);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: userData.email, password: userData.password });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user.role).toBe('user');
  });

  test('login uses the stored role instead of a client-supplied role', async () => {
    await request(app).post('/api/auth/register').send({
      ...userData,
      role: 'admin',
    });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: userData.email, password: userData.password, role: 'user' });

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('admin');
  });

  test('should not login with invalid credentials', async () => {
    await request(app).post('/api/auth/register').send(userData);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: userData.email, password: 'wrongpassword' });
    expect(res.status).toBe(401);
    expect(res.body.message).toContain('Invalid email or password');
  });

  test('should return current user for valid token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(userData);
    const token = res.body.token;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe(userData.email);
  });

  test('should list team members without exposing credentials', async () => {
    const registerRes = await request(app).post('/api/auth/register').send({
      ...userData,
      role: 'admin',
    });
    await request(app).post('/api/auth/register').send({
      name: 'Engineer User',
      email: 'engineer@example.com',
      password: 'password123',
    });
    const res = await request(app)
      .get('/api/auth/members')
      .set('Authorization', `Bearer ${registerRes.body.token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      name: 'Engineer User',
      email: 'engineer@example.com',
      activeIncidentCount: 0,
    });
    expect(res.body[0]).not.toHaveProperty('password');
  });

  test('ranks engineers by active incident workload', async () => {
    const lead = await request(app).post('/api/auth/register').send({
      ...userData,
      role: 'admin',
    });
    const busyEngineer = await request(app).post('/api/auth/register').send({
      name: 'A Busy Engineer',
      email: 'busy@example.com',
      password: 'password123',
    });
    const lightlyLoadedEngineer = await request(app).post('/api/auth/register').send({
      name: 'Z Lightly Loaded Engineer',
      email: 'light@example.com',
      password: 'password123',
    });
    const Incident = require('../models/Incident');
    const sharedIncident = {
      description: 'Test incident',
      affectedService: 'API',
      severity: 'Medium',
      user: lead.body.user.id,
    };
    await Incident.create([
      {
        ...sharedIncident,
        title: 'Busy engineer open incident',
        assignedTo: busyEngineer.body.user.id,
        status: 'Open',
      },
      {
        ...sharedIncident,
        title: 'Busy engineer in-progress incident',
        assignedTo: busyEngineer.body.user.id,
        status: 'In Progress',
      },
      {
        ...sharedIncident,
        title: 'Resolved incident',
        assignedTo: lightlyLoadedEngineer.body.user.id,
        status: 'Resolved',
      },
    ]);

    const res = await request(app)
      .get('/api/auth/members')
      .set('Authorization', `Bearer ${lead.body.token}`);

    expect(res.status).toBe(200);
    expect(res.body.map(({ name }) => name)).toEqual([
      'Z Lightly Loaded Engineer',
      'A Busy Engineer',
    ]);
    expect(res.body.map(({ activeIncidentCount }) => activeIncidentCount)).toEqual([0, 2]);
  });

  test('should deny member listing to engineers', async () => {
    await request(app).post('/api/auth/register').send(userData);
    const engineerRes = await request(app).post('/api/auth/register').send({
      name: 'Engineer User',
      email: 'engineer@example.com',
      password: 'password123',
    });
    const res = await request(app)
      .get('/api/auth/members')
      .set('Authorization', `Bearer ${engineerRes.body.token}`);

    expect(res.status).toBe(403);
  });

  test('should return 401 for invalid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalidtoken');
    expect(res.status).toBe(401);
  });

  test('should return 401 when no token provided', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});

describe('Incidents', () => {
  const userData = {
    name: 'Owner User',
    email: 'owner@example.com',
    password: 'password123',
  };

  const incidentData = {
    title: 'Server Outage',
    description: 'Main server is down',
    affectedService: 'Database',
    severity: 'Critical',
    status: 'Open',
  };

  let authToken;

  beforeEach(async () => {
    const res = await request(app).post('/api/auth/register').send({
      ...userData,
      role: 'admin',
    });
    authToken = res.body.token;
  });

  test('should create an incident', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send(incidentData);
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Server Outage');
    expect(res.body.severity).toBe('Critical');
  });

  test('should share incidents across authenticated team members', async () => {
    await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send(incidentData);

    const teammate = await request(app).post('/api/auth/register').send({
      name: 'Teammate',
      email: 'teammate@example.com',
      password: 'password123',
    });
    const res = await request(app)
      .get('/api/incidents')
      .set('Authorization', `Bearer ${teammate.body.token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].createdBy.name).toBe('Owner User');
  });

  test('should not create incident with missing fields', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Test' });
    expect(res.status).toBe(400);
  });

  test('should get a single incident by id', async () => {
    const createRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send(incidentData);

    const res = await request(app)
      .get(`/api/incidents/${createRes.body._id}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Server Outage');
  });

  test('assigned engineers can update status only', async () => {
    const engineerRes = await request(app).post('/api/auth/register').send({
      name: 'Assigned Engineer',
      email: 'engineer@example.com',
      password: 'password123',
    });
    const createRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ ...incidentData, assignedTo: engineerRes.body.user.id });
    expect(createRes.status).toBe(201);
    expect(createRes.body.assignedTo.name).toBe('Assigned Engineer');

    const detailRes = await request(app)
      .get(`/api/incidents/${createRes.body._id}`)
      .set('Authorization', `Bearer ${engineerRes.body.token}`);
    expect(detailRes.status).toBe(200);

    const updateRes = await request(app)
      .put(`/api/incidents/${createRes.body._id}`)
      .set('Authorization', `Bearer ${engineerRes.body.token}`)
      .send({ status: 'Resolved' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.status).toBe('Resolved');
    expect(updateRes.body.resolutionNotes).toBe('');
    expect(updateRes.body.updatedBy.name).toBe('Assigned Engineer');

    const restrictedRes = await request(app)
      .put(`/api/incidents/${createRes.body._id}`)
      .set('Authorization', `Bearer ${engineerRes.body.token}`)
      .send({ resolutionNotes: 'Changed by engineer' });
    expect(restrictedRes.status).toBe(403);
  });

  test('should reject assignment to a non-member id', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ ...incidentData, assignedTo: '000000000000000000000000' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Assigned engineer not found');
  });

  test('engineers cannot create or delete shared incidents', async () => {
    const engineerRes = await request(app).post('/api/auth/register').send({
      name: 'Engineer User',
      email: 'engineer@example.com',
      password: 'password123',
    });
    const createRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${engineerRes.body.token}`)
      .send(incidentData);
    expect(createRes.status).toBe(403);

    const incidentRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send(incidentData);
    const deleteRes = await request(app)
      .delete(`/api/incidents/${incidentRes.body._id}`)
      .set('Authorization', `Bearer ${engineerRes.body.token}`);
    expect(deleteRes.status).toBe(403);
  });

  test('should not let an unassigned engineer update incident status', async () => {
    const createRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send(incidentData);
    const engineerRes = await request(app).post('/api/auth/register').send({
      name: 'Unassigned Engineer',
      email: 'unassigned@example.com',
      password: 'password123',
    });

    const res = await request(app)
      .put(`/api/incidents/${createRes.body._id}`)
      .set('Authorization', `Bearer ${engineerRes.body.token}`)
      .send({ status: 'Resolved', resolutionNotes: 'Fixed the issue' });
    expect(res.status).toBe(403);
  });

  test('should delete an incident', async () => {
    const createRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send(incidentData);

    const res = await request(app)
      .delete(`/api/incidents/${createRes.body._id}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);

    // Verify deleted
    const getRes = await request(app)
      .get(`/api/incidents/${createRes.body._id}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(getRes.status).toBe(404);
  });

  test('should get incident statistics', async () => {
    await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send(incidentData);

    const teammate = await request(app).post('/api/auth/register').send({
      name: 'Teammate',
      email: 'teammate@example.com',
      password: 'password123',
      role: 'admin',
    });
    await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${teammate.body.token}`)
      .send({ ...incidentData, title: 'Teammate incident', status: 'Resolved' });

    const res = await request(app)
      .get('/api/incidents/stats')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('total', 2);
    expect(res.body).toHaveProperty('open');
    expect(res.body).toHaveProperty('inProgress');
    expect(res.body).toHaveProperty('resolved');
    expect(res.body).toHaveProperty('critical');
  });

  test('should filter incidents by severity', async () => {
    await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ ...incidentData, severity: 'High' });
    await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ ...incidentData, severity: 'Critical' });

    const res = await request(app)
      .get('/api/incidents?severity=Critical')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].severity).toBe('Critical');
  });
});
