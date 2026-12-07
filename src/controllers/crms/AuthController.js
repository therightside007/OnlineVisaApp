const fs = require("fs");
const path = require("path");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const sgMail = require("@sendgrid/mail");
const handlebars = require("handlebars");
const uniqid = require("uniqid");
const speakeasy = require("speakeasy");
const qrcode = require("qrcode");
const User = require("../../models/User");
const VerifyToken = require("../../models/VerifyToken");
const Setting = require("../../models/Setting");
const Logo = require("../../models/Logo");

const login = async (req, res) => {
  try {
    let { email, password } = req.body;
    email = email.toLowerCase();
    let user = await User.findOne({ email }).populate(["currency", "group"]);
    if (!user) {
      res.json({
        status: false,
        msg: "The user registered with the email does not exist.",
      });
    } else if (!bcrypt.compareSync(password, user.password)) {
      res.json({
        status: false,
        msg: "The password does not match.",
      });
    } else {
      if (!user.status) {
        res.json({
          status: false,
          msg: "Please wait for your administrator to allow this account.",
        });
      } else {
        if (user.is2FAEnabled) {
          res.json({
            status: true,
            userId: user._id,
            is2FAEnabled: true,
          });
        } else {
          let token = jwt.sign(
            {
              user_id: user._id,
              email: user.email,
              role: user.role,
            },
            "a1A!s2S@d3D#f4F$",
            {
              expiresIn: "24h",
            }
          );
          res.json({
            status: true,
            userData: user,
            accessToken: token,
            msg: "Successfully logged in.",
          });
        }
      }
    }
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const me = async (req, res) => {
  let token = req.headers.authorization;
  jwt.verify(token, "a1A!s2S@d3D#f4F$", async (err, user) => {
    if (err) {
      return res.sendStatus(401);
    }
    let userData = await User.findById(user.user_id).populate([
      "currency",
      "group",
    ]);
    res.json({ userData });
  });
};

const getUserById = async (req, res) => {
  const { id } = req.params;
  const user = await User.findById(id);
  res.json(user);
};

const updateProfile = async (req, res) => {
  try {
    let { id } = req.params;
    let data = req.body;
    if (data.email) data.email = data.email.toLowerCase();
    if (req.file) data["avatar"] = req.file.filename;

    await User.findByIdAndUpdate(id, data);

    res.json({
      status: true,
      msg: "Successfully updated.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const changePassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(id);
    if (user.role === "agent") {
      if (bcrypt.compareSync(currentPassword, user.password)) {
        const salt = bcrypt.genSaltSync(10);
        const password = bcrypt.hashSync(newPassword, salt);
        await user.update({ password: password, plainPassword: newPassword });
        const setting = await Setting.findOne();
        const logo = await Logo.findOne({ type: "email" });
        const logoUrl = logo
          ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
          : `${process.env.BASE_URL}/images/logo.png`;
        sgMail.setApiKey(
          setting !== null && setting.SENDGRID_API_KEY !== ""
            ? setting.SENDGRID_API_KEY
            : process.env.SENDGRID_API_KEY
        );

        const passwordEmailTemplate = fs.readFileSync(
          path.join(__dirname, "../../templates/passwordEmail.ejs"),
          "utf-8"
        );
        const passwordParams = {
          logoUrl: logoUrl,
          agentName: `${user.firstName} ${user.lastName}`,
          corpName: user.corpName,
          loginLink: `${process.env.BASE_URL}/crms/login`,
        };
        const compiledPasswordEmailTemplate = handlebars.compile(
          passwordEmailTemplate
        );
        const passwordEmailHtml = compiledPasswordEmailTemplate(passwordParams);
        await sgMail.send({
          to: user.email,
          from:
            setting !== null && setting.SENDGRID_USER !== ""
              ? setting.SENDGRID_USER
              : process.env.SENDGRID_USER,
          subject: "Password changed - IrVisa",
          html: passwordEmailHtml,
        });
        res.json({
          status: true,
          msg: "Successfully changed.",
        });
      } else {
        res.json({
          status: false,
          msg: "Old password is incorrect.",
        });
      }
    } else {
      if (bcrypt.compareSync(currentPassword, user.password)) {
        const salt = bcrypt.genSaltSync(10);
        const password = bcrypt.hashSync(newPassword, salt);
        await user.update({ password: password });
        res.json({
          status: true,
          msg: "Successfully changed.",
        });
      } else {
        res.json({
          status: false,
          msg: "Old password is incorrect.",
        });
      }
    }
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const verifyEmail = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email });
    const token = uniqid();
    if (user) {
      await VerifyToken.create({
        email: email,
        token: token,
      });
      const logo = await Logo.findOne({ type: "email" });
      const logoUrl = logo
        ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
        : `${process.env.BASE_URL}/images/logo.png`;
      const setting = await Setting.findOne();
      sgMail.setApiKey(
        setting !== null && setting.SENDGRID_API_KEY !== ""
          ? setting.SENDGRID_API_KEY
          : process.env.SENDGRID_API_KEY
      );
      const verifyEmailTemplate = fs.readFileSync(
        path.join(__dirname, "../../templates/verifyEmail.ejs"),
        "utf-8"
      );
      const verifyParams = {
        logoUrl: logoUrl,
        agentName: `${user.firstName} ${user.lastName}`,
        corpName: user.corpName,
        resetPasswordLink: `${process.env.BASE_URL}/crms/reset-password?token=${token}`,
      };
      const compiledVerifyEmailTemplate =
        handlebars.compile(verifyEmailTemplate);
      const verifyEmailHtml = compiledVerifyEmailTemplate(verifyParams);
      await sgMail.send({
        to: email,
        from:
          setting !== null && setting.SENDGRID_USER !== ""
            ? setting.SENDGRID_USER
            : process.env.SENDGRID_USER,
        subject: "Reset Password",
        html: verifyEmailHtml,
      });

      res.json({
        status: true,
        msg: "We have just sent email. Please check your email box.",
      });
    } else {
      res.json({
        status: false,
        msg: "The user registered with that email does not exist.",
      });
    }
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const validToken = async (req, res) => {
  try {
    const { token } = req.body;
    const verifyToken = await VerifyToken.findOne({ token: token });
    if (verifyToken !== null) {
      res.json({
        status: true,
      });
    } else {
      res.json({
        status: false,
        msg: "The token is not available.",
      });
    }
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    const { _id, email } = await VerifyToken.findOne({ token: token });
    const salt = bcrypt.genSaltSync(10);
    const newPassword = bcrypt.hashSync(password, salt);
    const user = await User.findOneAndUpdate(
      { email: email },
      { password: newPassword, plainPassword: password }
    );
    await VerifyToken.findByIdAndDelete(_id);

    const logo = await Logo.findOne({ type: "email" });
    const logoUrl = logo
      ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
      : `${process.env.BASE_URL}/images/logo.png`;
    const setting = await Setting.findOne();
    sgMail.setApiKey(
      setting !== null && setting.SENDGRID_API_KEY !== ""
        ? setting.SENDGRID_API_KEY
        : process.env.SENDGRID_API_KEY
    );
    const passwordEmailTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/passwordEmail.ejs"),
      "utf-8"
    );
    const passwordParams = {
      logoUrl: logoUrl,
      agentName: `${user.firstName} ${user.lastName}`,
      corpName: user.corpName,
      loginLink: `${process.env.BASE_URL}/crms/login`,
    };
    const compiledPasswordEmailTemplate = handlebars.compile(
      passwordEmailTemplate
    );
    const passwordEmailHtml = compiledPasswordEmailTemplate(passwordParams);
    await sgMail.send({
      to: email,
      from:
        setting !== null && setting.SENDGRID_USER !== ""
          ? setting.SENDGRID_USER
          : process.env.SENDGRID_USER,
      subject: "Password Reset",
      html: passwordEmailHtml,
    });
    res.json({
      status: true,
      msg: "We have just sent email. please check your email box.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const enable2FA = async (req, res) => {
  try {
    const { userId } = req.body;
    const secret = speakeasy.generateSecret({ length: 20 });
    await User.findByIdAndUpdate(userId, { secretKey: secret.base32 });
    const user = await User.findById(userId);
    // const otpauthURL = `otpauth://topt/IrVisa:${user.firstName}${user.lastName}?secret=${user.secretKey}&issuer=IrVisa`;
    const qrCode = await qrcode.toDataURL(secret.otpauth_url);
    return res.json({
      status: true,
      secretKey: user.secretKey,
      qrCode: qrCode,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: "Error enabling 2FA.",
    });
  }
};

const confirmEnable2FA = async (req, res) => {
  try {
    const { userId, token } = req.body;
    const user = await User.findById(userId);
    const verified = speakeasy.totp.verify({
      secret: user.secretKey,
      encoding: "base32",
      token: token,
    });
    if (verified) {
      await User.findByIdAndUpdate(userId, {
        is2FAEnabled: true,
      });
      return res.json({
        status: true,
      });
    } else {
      // await User.findByIdAndUpdate(userId, {
      //     is2FAEnabled: true
      // });
      // return res.json({
      //     status: true
      // });
      return res.json({
        status: false,
        msg: "2FA Token is invalid.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const disable2FA = async (req, res) => {
  try {
    const { userId, token } = req.body;
    const user = await User.findById(userId);
    const verified = speakeasy.totp.verify({
      secret: user.secretKey,
      encoding: "base32",
      token: token,
    });

    if (verified) {
      await User.findByIdAndUpdate(userId, {
        secretKey: "",
        is2FAEnabled: false,
      });

      return res.json({
        status: true,
        msg: "Successfully disabled.",
      });
    } else {
      return res.json({
        status: false,
        msg: "2FA Token is invalid.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const verify2FA = async (req, res) => {
  try {
    const { userId, token } = req.body;
    console.log(userId);
    const user = await User.findById(userId);
    const verified = speakeasy.totp.verify({
      secret: user.secretKey,
      encoding: "base32",
      token: token,
    });
    if (verified) {
      let token = jwt.sign(
        {
          user_id: user._id,
          email: user.email,
          role: user.role,
        },
        "a1A!s2S@d3D#f4F$",
        {
          expiresIn: "24h",
        }
      );

      return res.json({
        status: true,
        userData: user,
        accessToken: token,
        msg: "Successfully logged in.",
      });
    } else {
      // let token = jwt.sign({
      //     user_id: user._id,
      //     email: user.email,
      //     role: user.role
      // }, "a1A!s2S@d3D#f4F$", {
      //     expiresIn: "24h"
      // });

      // return res.json({
      //     status: true,
      //     userData: user,
      //     accessToken: token,
      //     msg: "Successfully logged in."
      // });
      return res.json({
        status: false,
        msg: "2FA Token is invalid.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

module.exports = {
  login,
  me,
  getUserById,
  updateProfile,
  changePassword,
  verifyEmail,
  validToken,
  resetPassword,
  enable2FA,
  confirmEnable2FA,
  disable2FA,
  verify2FA,
};
