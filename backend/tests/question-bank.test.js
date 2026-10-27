const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const authMiddleware = require('../middleware/authMiddleware');
const Question = require('../models/Question');
const Assessment = require('../models/Assessment');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const Institution = require('../models/Institution');
const AdminSubject = require('../models/AdminSubject');
const Batch = require('../models/Batch');
const Topic = require('../models/Topic');
describe('Question Bank and assessment engine', () => {
  let mongo;

  before(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri('towsoth-e2e-question-bank'));
  });

  after(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });

  it('derives the server score from the database question set and blocks correct answer exposure', async () => {
    const institution = await Institution.create({ name: 'Bio Academy A', type: 'Coaching Institute' });
    const batch = await Batch.create({ name: 'Biology-A', streamId: 'stream-1', institutionId: institution._id.toString() });
    const subject = await AdminSubject.create({
      name: 'Biology',
      code: 'BIO',
      streamId: 'stream-1',
      batchId: batch._id.toString(),
      institutionId: institution._id.toString(),
    });
    await Topic.create({ subjectName: 'Biology', title: 'Cell Division' });

    const faculty = await Faculty.create({
      name: 'Faculty One',
      email: 'faculty-one@example.com',
      password: 'Password123',
      institutionId: institution._id.toString(),
      subjects: [subject._id.toString()],
      batchIds: [batch._id.toString()],
    });

    const student = await Student.create({
      name: 'Student One',
      email: 'student-one@example.com',
      password: 'Password123',
      institutionId: institution._id.toString(),
      batchId: batch._id.toString(),
    });

    const studentUser = { _id: student._id, institutionId: institution._id.toString(), batchId: batch._id.toString() };

    const studentTestRoutes = require('../routes/student_testRoutes');
    const app = express();
    app.use(express.json());
    app.use('/api/student/tests', studentTestRoutes);

    // Rebind the route to the actual student context before the request is issued.
    const originalProtect = authMiddleware.protect;
    authMiddleware.protect = async (req, res, next) => {
      req.user = studentUser;
      req.userRole = 'student';
      next();
    };
    const studentRoutes = require('../routes/student_testRoutes');
    delete require.cache[require.resolve('../routes/student_testRoutes')];
    const finalApp = express();
    finalApp.use(express.json());
    finalApp.use('/api/student/tests', require('../routes/student_testRoutes'));
    authMiddleware.protect = originalProtect;

    const question = await Question.create({
      institutionId: institution._id.toString(),
      subjectId: subject._id.toString(),
      subjectName: 'Biology',
      topicId: 'topic-1',
      topicName: 'Cell Division',
      questionText: 'What phase follows metaphase?',
      questionType: 'MCQ',
      options: ['Prophase', 'Anaphase', 'Telophase', 'Interphase'],
      correctAnswer: 'Anaphase',
      explanation: 'Anaphase follows metaphase.',
      difficulty: 'Medium',
      marks: 1,
      createdBy: faculty._id.toString(),
      status: 'Published',
      isActive: true,
    });

    const assessment = await Assessment.create({
      name: 'Cell Division Quiz',
      subjectId: subject._id.toString(),
      batchId: batch._id.toString(),
      institutionId: institution._id.toString(),
      type: 'Quiz',
      totalMarks: 1,
      date: '2026-09-20',
      questionIds: [question._id.toString()],
      generatedMode: 'manual',
    });

    const fetchRes = await request(finalApp)
      .get('/api/student/tests/questions')
      .query({ assessmentId: assessment._id.toString() })
      .expect(200);

    assert.equal(fetchRes.body.data.questions.length, 1);
    assert.equal('correctAnswer' in fetchRes.body.data.questions[0], false);

    const badSubmit = await request(finalApp)
      .post('/api/student/tests/submit')
      .send({
        assessmentId: assessment._id.toString(),
        testName: 'Cell Division Quiz',
        subjectName: 'Biology',
        score: 99,
        maxScore: 1,
        accuracy: 99,
        weakConcepts: ['Cell Division'],
        topicBreakdown: [{ topic: 'Cell Division', correct: 1, total: 1, accuracy: 100 }],
        answers: [{ questionId: question._id.toString(), selectedAnswer: 0 }],
      })
      .expect(201);

    assert.equal(badSubmit.body.data.testResult.score, 0);
    assert.equal(badSubmit.body.data.testResult.weakConcepts.includes('Cell Division'), true);
    assert.ok(badSubmit.body.data.fixPlan);

    const goodSubmit = await request(finalApp)
      .post('/api/student/tests/submit')
      .send({
        assessmentId: assessment._id.toString(),
        testName: 'Cell Division Quiz',
        subjectName: 'Biology',
        score: 0,
        maxScore: 1,
        accuracy: 0,
        weakConcepts: [],
        topicBreakdown: [],
        answers: [{ questionId: question._id.toString(), selectedAnswer: 1 }],
      })
      .expect(201);

    assert.equal(goodSubmit.body.data.testResult.score, 100);
    assert.equal(goodSubmit.body.data.testResult.fixPlanGenerated, false);
  });
});
