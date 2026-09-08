const SuperAdmin = require("../models/SuperAdmin");
const Admin = require("../models/Admin");

const bootstrapAccounts = async () => {
  const saCount = await SuperAdmin.countDocuments();
  if (saCount === 0 && process.env.SUPER_ADMIN_EMAIL && process.env.SUPER_ADMIN_PASSWORD) {
    await SuperAdmin.create({
      name: process.env.SUPER_ADMIN_NAME || "Super Admin",
      email: process.env.SUPER_ADMIN_EMAIL,
      password: process.env.SUPER_ADMIN_PASSWORD,
    });
    console.log(`✅  Super Admin bootstrapped: ${process.env.SUPER_ADMIN_EMAIL}`);
  }

  const adminCount = await Admin.countDocuments();
  if (adminCount === 0 && process.env.MASTER_ADMIN_EMAIL && process.env.MASTER_ADMIN_PASSWORD) {
    await Admin.create({
      name: process.env.MASTER_ADMIN_NAME || "Admin",
      email: process.env.MASTER_ADMIN_EMAIL,
      password: process.env.MASTER_ADMIN_PASSWORD,
      isMaster: true,
    });
    console.log(`✅  Master Admin bootstrapped: ${process.env.MASTER_ADMIN_EMAIL}`);
  }
};

module.exports = bootstrapAccounts;
