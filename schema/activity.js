"use strict";

const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: [
      "PHOTO_UPLOAD",
      "NEW_COMMENT",
      "USER_REGISTER",
      "USER_LOGIN",
      "USER_LOGOUT",
      "PHOTO_LIKE",
      "PHOTO_UNLIKE",
      "PHOTO_DELETE",
      "COMMENT_DELETE",
      "USER_DELETE",
      "PHOTO_TAG",
      "FAVORITE_ADD",
      "FAVORITE_REMOVE",
    ],
  },
  date_time: { type: Date, default: Date.now },
  user_id: { type: mongoose.Schema.Types.ObjectId, required: true },
  photo_id: mongoose.Schema.Types.ObjectId,
  comment_id: mongoose.Schema.Types.ObjectId,
  tagged_user_id: mongoose.Schema.Types.ObjectId,
});

activitySchema.index({ date_time: -1 });
activitySchema.index({ user_id: 1, date_time: -1 });

const Activity = mongoose.model("Activity", activitySchema);

module.exports = Activity;
