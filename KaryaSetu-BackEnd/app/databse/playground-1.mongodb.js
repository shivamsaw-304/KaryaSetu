use("KaryaSetu");

db.createCollection("users");

db.users.insertOne({
    name: "Shivam",
    email: "shivam@example.com",
    role: "client",
    status: "active",
    createdAt: new Date()
});

db.users.find();