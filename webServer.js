/**
 * This builds on the webServer of previous projects in that it exports the
 * current directory via webserver listing on a hard code (see portno below)
 * port. It also establishes a connection to the MongoDB named 'cs142project6'.
 *
 * To start the webserver run the command:
 *    node webServer.js
 *
 * Note that anyone able to connect to localhost:portNo will be able to fetch
 * any file accessible to the current user in the current directory or any of
 * its children.
 *
 * This webServer exports the following URLs:
 * /            - Returns a text status message. Good for testing web server
 *                running.
 * /test        - Returns the SchemaInfo object of the database in JSON format.
 *                This is good for testing connectivity with MongoDB.
 * /test/info   - Same as /test.
 * /test/counts - Returns the population counts of the cs142 collections in the
 *                database. Format is a JSON object with properties being the
 *                collection name and the values being the counts.
 *
 * The following URLs need to be changed to fetch there reply values from the
 * database:
 * /user/list         - Returns an array containing all the User objects from
 *                      the database (JSON format).
 * /user/:id          - Returns the User object with the _id of id (JSON
 *                      format).
 * /photosOfUser/:id  - Returns an array with all the photos of the User (id).
 *                      Each photo should have all the Comments on the Photo
 *                      (JSON format).
 */

const mongoose = require("mongoose");
mongoose.Promise = require("bluebird");

const async = require("async");
const fs = require("fs");
const path = require("path");

const express = require("express");
const session = require("express-session");
const bodyParser = require("body-parser");
const multer = require("multer");
const app = express();

// Load the Mongoose schema for User, Photo, and SchemaInfo
const User = require("./schema/user.js");
const Photo = require("./schema/photo.js");
const SchemaInfo = require("./schema/schemaInfo.js");
const Activity = require("./schema/activity.js");

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}
mongoose.set("strictQuery", false);
mongoose.connect("mongodb://127.0.0.1/cs142project6", {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

app.use(
  session({
    secret: process.env.SESSION_SECRET || "secretKey",
    resave: false,
    saveUninitialized: false,
  })
);
app.use(bodyParser.json());

// Used later for photo upload handling (field name: 'uploadedphoto').
app.locals.processFormBody = multer({ storage: multer.memoryStorage() }).single(
  "uploadedphoto"
);

// We have the express static module
// (http://expressjs.com/en/starter/static-files.html) do all the work for us.
app.use(express.static(__dirname));

function getSessionUserId(request) {
  return request.session && request.session.user_id;
}

function toObjectIdString(id) {
  return id ? String(id) : "";
}

function logActivity(type, userId, fields) {
  if (!userId) {
    return Promise.resolve();
  }
  const doc = {
    type,
    user_id: userId,
    ...(fields || {}),
  };
  return Activity.create(doc).catch(function (err) {
    // Never crash the server due to activity logging.
    console.error("Activity logging failed:", err);
  });
}

function parseBoolean(value) {
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "string") {
    return value.toLowerCase() === "true";
  }
  return false;
}

function canViewerSeePhoto(photo, viewerId) {
  if (!photo) {
    return false;
  }
  const viewer = toObjectIdString(viewerId);
  const owner = toObjectIdString(photo.user_id);
  if (viewer && owner && viewer === owner) {
    return true;
  }

  if (!photo.sharing_list_specified) {
    return true;
  }
  const list = Array.isArray(photo.sharing_list) ? photo.sharing_list : [];
  return list.map(String).includes(viewer);
}

function getVisiblePhotosOfUserQuery(ownerId, viewerId) {
  const viewer = toObjectIdString(viewerId);
  const owner = toObjectIdString(ownerId);

  if (viewer && owner && viewer === owner) {
    return { user_id: ownerId };
  }

  return {
    user_id: ownerId,
    $or: [
      { sharing_list_specified: false },
      { sharing_list_specified: true, sharing_list: viewerId },
    ],
  };
}

function sessionAuthMiddleware(request, response, next) {
  const { method, path: requestPath } = request;

  // Allow static files (served above) and a few public endpoints.
  if (requestPath === "/" || requestPath.startsWith("/test")) {
    next();
    return;
  }

  if (method === "POST" && requestPath === "/admin/login") {
    next();
    return;
  }

  if (method === "POST" && requestPath === "/admin/logout") {
    next();
    return;
  }

  // Registration is allowed without being logged in.
  if (method === "POST" && requestPath === "/user") {
    next();
    return;
  }

  if (!getSessionUserId(request)) {
    response.sendStatus(401);
    return;
  }
  next();
}

app.use(sessionAuthMiddleware);

app.get("/", function (request, response) {
  response.send("Simple web server of files from " + __dirname);
});

/**
 * POST /admin/login
 * Body: { login_name, password }
 * Sets session.user_id on success and returns minimal user object (tests require _id).
 */
app.post("/admin/login", function (request, response) {
  const loginName = request.body && request.body.login_name;
  const password = request.body && request.body.password;

  if (typeof loginName !== "string" || loginName.trim() === "") {
    response.status(400).send("Missing login_name");
    return;
  }

  User.findOne({ login_name: loginName })
    .select("_id first_name last_name login_name password")
    .lean()
    .exec(function (err, user) {
      if (err) {
        console.error("Error in /admin/login:", err);
        response.status(500).send(JSON.stringify(err));
        return;
      }

      if (!user) {
        response.status(400).send("Invalid login_name");
        return;
      }

      // Passwords are stored in clear text for this assignment.
      if (typeof password !== "string" || password !== user.password) {
        response.status(400).send("Invalid password");
        return;
      }

      request.session.user_id = user._id;
      logActivity("USER_LOGIN", user._id);
      response.status(200).send({
        _id: user._id,
        first_name: user.first_name,
        last_name: user.last_name,
        login_name: user.login_name,
      });
    });
});

/**
 * GET /admin/session
 * Returns the currently logged-in user (minimal fields) if session is valid.
 */
app.get("/admin/session", function (request, response) {
  const userId = getSessionUserId(request);
  if (!userId) {
    response.sendStatus(401);
    return;
  }

  User.findById(userId)
    .select("_id first_name last_name")
    .lean()
    .exec(function (err, user) {
      if (err || !user) {
        response.sendStatus(401);
        return;
      }
      response.status(200).send(user);
    });
});

/**
 * POST /admin/logout
 * Clears session state.
 */
app.post("/admin/logout", function (request, response) {
  const userId = getSessionUserId(request);
  if (!userId) {
    response.status(400).send("Not logged in");
    return;
  }

  request.session.destroy(function (err) {
    if (err) {
      console.error("Error in /admin/logout:", err);
      response.status(500).send(JSON.stringify(err));
      return;
    }
    logActivity("USER_LOGOUT", userId);
    response.sendStatus(200);
  });
});

/**
 * POST /commentsOfPhoto/:photo_id
 * Body: { comment }
 */
app.post("/commentsOfPhoto/:photo_id", function (request, response) {
  const userId = getSessionUserId(request);
  const photoId = request.params.photo_id;
  const commentText = request.body && request.body.comment;
  const mentionIds = request.body && request.body.mentions;

  if (!isValidObjectId(photoId)) {
    response.status(400).send("Invalid photo id");
    return;
  }

  if (typeof commentText !== "string" || commentText.trim() === "") {
    response.status(400).send("Empty comment");
    return;
  }

  Photo.findById(photoId)
    .exec(function (err, photo) {
      if (err) {
        console.error("Error in /commentsOfPhoto/:photo_id:", err);
        response.status(500).send(JSON.stringify(err));
        return;
      }
      if (!photo) {
        response.status(400).send("Photo not found");
        return;
      }

      if (!canViewerSeePhoto(photo, userId)) {
        response.sendStatus(401);
        return;
      }

      const mentions = Array.isArray(mentionIds)
        ? mentionIds.filter((x) => isValidObjectId(x))
        : [];

      // Validate mentioned users exist (ignore invalid ids without crashing).
      const mentionsQuery = mentions.length
        ? User.find({ _id: { $in: mentions } }).select("_id").lean().exec()
        : Promise.resolve([]);

      mentionsQuery
        .then(function (existingUsers) {
          const validMentionIdStrings = new Set(
            (existingUsers || []).map((u) => String(u._id))
          );
          const validMentions = mentions.filter((m) => validMentionIdStrings.has(String(m)));

          photo.comments = photo.comments || [];
          const newComment = {
            comment: commentText,
            user_id: userId,
            date_time: new Date(),
            mentions: validMentions,
          };
          photo.comments.push(newComment);

          photo.save(function (saveErr, saved) {
            if (saveErr) {
              console.error("Error saving comment:", saveErr);
              response.status(500).send(JSON.stringify(saveErr));
              return;
            }
            const savedComment = saved && saved.comments && saved.comments[saved.comments.length - 1];
            logActivity("NEW_COMMENT", userId, {
              photo_id: photo._id,
              comment_id: savedComment && savedComment._id,
            });
            response.sendStatus(200);
          });
          return null;
        })
        .catch(function (mentionErr) {
          console.error("Error validating mentions:", mentionErr);
          response.status(500).send(JSON.stringify(mentionErr));
        });
    });
});

/**
 * POST /photos/new
 * Multipart form with field 'uploadedphoto'
 */
app.post("/photos/new", function (request, response) {
  const userId = getSessionUserId(request);

  app.locals.processFormBody(request, response, function (err) {
    if (err || !request.file) {
      response.status(400).send("Missing file");
      return;
    }

    if (
      typeof request.file.mimetype !== "string" ||
      !request.file.mimetype.startsWith("image/")
    ) {
      response.status(400).send("Invalid file type");
      return;
    }

    const timestamp = new Date().valueOf();
    const originalName = request.file.originalname || "upload";
    const filename = "U" + String(timestamp) + "_" + originalName;

    const imagesDir = path.join(__dirname, "images");
    try {
      fs.mkdirSync(imagesDir, { recursive: true });
    } catch (mkdirErr) {
      console.error("Error creating images directory:", mkdirErr);
      response.status(500).send(JSON.stringify(mkdirErr));
      return;
    }

    fs.writeFile(path.join(imagesDir, filename), request.file.buffer, function (writeErr) {
      if (writeErr) {
        console.error("Error writing uploaded file:", writeErr);
        response.status(500).send(JSON.stringify(writeErr));
        return;
      }

      const sharingListSpecified = parseBoolean(request.body && request.body.sharing_list_specified);
      let sharingList = [];
      const rawSharingList = request.body && request.body.sharing_list;
      if (typeof rawSharingList === "string" && rawSharingList.trim() !== "") {
        try {
          const parsed = JSON.parse(rawSharingList);
          if (Array.isArray(parsed)) {
            sharingList = parsed;
          }
        } catch (e) {
          // Ignore parsing errors; treat as empty list.
          sharingList = [];
        }
      }
      if (!Array.isArray(sharingList)) {
        sharingList = [];
      }
      sharingList = sharingList.filter((x) => isValidObjectId(x));

      Photo.create({
        file_name: filename,
        date_time: new Date(),
        user_id: userId,
        comments: [],
        sharing_list_specified: sharingListSpecified,
        sharing_list: sharingListSpecified ? sharingList : [],
        likes: [],
        tags: [],
      })
        .then(function (photoObj) {
          logActivity("PHOTO_UPLOAD", userId, { photo_id: photoObj._id });
          response.status(200).send({ _id: photoObj._id, file_name: photoObj.file_name });
        })
        .catch(function (createErr) {
          console.error("Error creating photo:", createErr);
          response.status(500).send(JSON.stringify(createErr));
        });
    });
  });
});

/**
 * POST /user
 * Registration endpoint (public).
 */
app.post("/user", function (request, response) {
  const body = request.body || {};
  const loginName = body.login_name;
  const password = body.password;
  const firstName = body.first_name;
  const lastName = body.last_name;

  function isNonEmptyString(value) {
    return typeof value === "string" && value.trim() !== "";
  }

  if (!isNonEmptyString(loginName)) {
    response.status(400).send("login_name is required");
    return;
  }
  if (!isNonEmptyString(password)) {
    response.status(400).send("password is required");
    return;
  }
  if (!isNonEmptyString(firstName) || !isNonEmptyString(lastName)) {
    response.status(400).send("first_name and last_name are required");
    return;
  }

  User.findOne({ login_name: loginName })
    .select("_id")
    .lean()
    .exec(function (err, existing) {
      if (err) {
        console.error("Error in /user (findOne):", err);
        response.status(500).send(JSON.stringify(err));
        return;
      }
      if (existing) {
        response.status(400).send("login_name already exists");
        return;
      }

      User.create({
        login_name: loginName,
        password: password,
        first_name: firstName,
        last_name: lastName,
        location: body.location || "",
        description: body.description || "",
        occupation: body.occupation || "",
        favorites: [],
      })
        .then(function (userObj) {
          logActivity("USER_REGISTER", userObj._id);
          response.status(200).send({
            _id: userObj._id,
            login_name: userObj.login_name,
            first_name: userObj.first_name,
            last_name: userObj.last_name,
          });
        })
        .catch(function (createErr) {
          console.error("Error in /user (create):", createErr);
          response.status(400).send(String(createErr));
        });
    });
});

/**
 * Use express to handle argument passing in the URL. This .get will cause
 * express to accept URLs with /test/<something> and return the something in
 * request.params.p1.
 * 
 * If implement the get as follows:
 * /test        - Returns the SchemaInfo object of the database in JSON format.
 *                This is good for testing connectivity with MongoDB.
 * /test/info   - Same as /test.
 * /test/counts - Returns an object with the counts of the different collections
 *                in JSON format.
 */
app.get("/test/:p1", function (request, response) {
  // Express parses the ":p1" from the URL and returns it in the request.params
  // objects.
  console.log("/test called with param1 = ", request.params.p1);

  const param = request.params.p1 || "info";

  if (param === "info") {
    // Fetch the SchemaInfo. There should only one of them. The query of {} will
    // match it.
    SchemaInfo.find({}, function (err, info) {
      if (err) {
        // Query returned an error. We pass it back to the browser with an
        // Internal Service Error (500) error code.
        console.error("Error in /user/info:", err);
        response.status(500).send(JSON.stringify(err));
        return;
      }
      if (info.length === 0) {
        // Query didn't return an error but didn't find the SchemaInfo object -
        // This is also an internal error return.
        response.status(500).send("Missing SchemaInfo");
        return;
      }

      // We got the object - return it in JSON format.
      console.log("SchemaInfo", info[0]);
      response.end(JSON.stringify(info[0]));
    });
  } else if (param === "counts") {
    // In order to return the counts of all the collections we need to do an
    // async call to each collections. That is tricky to do so we use the async
    // package do the work. We put the collections into array and use async.each
    // to do each .count() query.
    const collections = [
      { name: "user", collection: User },
      { name: "photo", collection: Photo },
      { name: "schemaInfo", collection: SchemaInfo },
    ];
    async.each(
      collections,
      function (col, done_callback) {
        col.collection.countDocuments({}, function (err, count) {
          col.count = count;
          done_callback(err);
        });
      },
      function (err) {
        if (err) {
          response.status(500).send(JSON.stringify(err));
        } else {
          const obj = {};
          for (let i = 0; i < collections.length; i++) {
            obj[collections[i].name] = collections[i].count;
          }
          response.end(JSON.stringify(obj));
        }
      }
    );
  } else {
    // If we know understand the parameter we return a (Bad Parameter) (400)
    // status.
    response.status(400).send("Bad param " + param);
  }
});

/**
 * URL /user/list - Returns all the User objects.
 */
app.get("/user/list", function (request, response) {
  User.find({})
    .select("_id first_name last_name")
    .lean()
    .exec(function (err, users) {
      if (err) {
        console.error("Error in /user/list:", err);
        response.status(500).send(JSON.stringify(err));
        return;
      }
      response.status(200).send(users);
    });
});

/**
 * URL /user/:id - Returns the information for User (id).
 */
app.get("/user/:id", function (request, response) {
  const id = request.params.id;
  if (!isValidObjectId(id)) {
    response.status(400).send("Invalid user id");
    return;
  }

  User.findById(id)
    .select("_id first_name last_name location description occupation")
    .lean()
    .exec(function (err, user) {
      if (err) {
        console.error("Error in /user/:id:", err);
        response.status(500).send(JSON.stringify(err));
        return;
      }
      if (!user) {
        response.status(400).send("User not found");
        return;
      }
      response.status(200).send(user);
    });
});

/**
 * GET /user/usage/:id
 * Returns usage summary for the viewed user based on photos visible to the logged-in viewer.
 */
app.get("/user/usage/:id", function (request, response) {
  const userId = request.params.id;
  const viewerId = getSessionUserId(request);

  if (!isValidObjectId(userId)) {
    response.status(400).send("Invalid user id");
    return;
  }

  User.findById(userId)
    .select("_id")
    .lean()
    .exec(function (userErr, user) {
      if (userErr) {
        response.status(500).send(JSON.stringify(userErr));
        return;
      }
      if (!user) {
        response.status(400).send("User not found");
        return;
      }

      Photo.find(getVisiblePhotosOfUserQuery(userId, viewerId))
        .select("_id file_name date_time comments")
        .lean()
        .exec(function (photoErr, photos) {
          if (photoErr) {
            response.status(500).send(JSON.stringify(photoErr));
            return;
          }
          const list = Array.isArray(photos) ? photos : [];
          if (list.length === 0) {
            response.status(200).send({ mostRecentPhoto: null, mostCommentedPhoto: null });
            return;
          }

          const mostRecent = list
            .slice()
            .sort((a, b) => new Date(b.date_time).valueOf() - new Date(a.date_time).valueOf())[0];

          let mostCommented = list[0];
          let maxComments = Array.isArray(list[0].comments) ? list[0].comments.length : 0;
          list.forEach((p) => {
            const count = Array.isArray(p.comments) ? p.comments.length : 0;
            if (count > maxComments) {
              mostCommented = p;
              maxComments = count;
            }
          });

          response.status(200).send({
            mostRecentPhoto: {
              photo_id: mostRecent._id,
              file_name: mostRecent.file_name,
              date_time: mostRecent.date_time,
            },
            mostCommentedPhoto: {
              photo_id: mostCommented._id,
              file_name: mostCommented.file_name,
              commentsCount: maxComments,
            },
          });
        });
    });
});

/**
 * GET /photosMentioningUser/:user_id
 * Returns photos that have comments which @mention the specified user.
 */
app.get("/photosMentioningUser/:user_id", function (request, response) {
  const mentionedUserId = request.params.user_id;
  const viewerId = getSessionUserId(request);
  if (!isValidObjectId(mentionedUserId)) {
    response.status(400).send("Invalid user id");
    return;
  }

  Photo.find({ "comments.mentions": mentionedUserId })
    .select("_id file_name user_id date_time sharing_list_specified sharing_list")
    .lean()
    .exec(function (err, photos) {
      if (err) {
        response.status(500).send(JSON.stringify(err));
        return;
      }
      const visible = (photos || []).filter((p) => canViewerSeePhoto(p, viewerId));
      const ownerIds = Array.from(new Set(visible.map((p) => String(p.user_id))));
      const ownersQuery = ownerIds.length
        ? User.find({ _id: { $in: ownerIds } }).select("_id first_name last_name").lean().exec()
        : Promise.resolve([]);

      ownersQuery
        .then(function (owners) {
          const ownerMap = {};
          (owners || []).forEach((u) => {
            ownerMap[String(u._id)] = { _id: u._id, first_name: u.first_name, last_name: u.last_name };
          });
          response.status(200).send(
            visible.map((p) => ({
              photo_id: p._id,
              file_name: p.file_name,
              date_time: p.date_time,
              owner: ownerMap[String(p.user_id)] || null,
              owner_id: p.user_id,
            }))
          );
        })
        .catch(function (ownerErr) {
          response.status(500).send(JSON.stringify(ownerErr));
        });
    });
});

/**
 * GET /activities
 * Returns the 5 most recent activities.
 */
app.get("/activities", function (request, response) {
  Activity.find({})
    .sort({ date_time: -1 })
    .limit(5)
    .lean()
    .exec(function (err, activities) {
      if (err) {
        response.status(500).send(JSON.stringify(err));
        return;
      }
      const list = activities || [];
      const userIds = Array.from(new Set(list.map((a) => String(a.user_id))));
      const photoIds = Array.from(
        new Set(list.filter((a) => a.photo_id).map((a) => String(a.photo_id)))
      );

      const usersQuery = userIds.length
        ? User.find({ _id: { $in: userIds } }).select("_id first_name last_name").lean().exec()
        : Promise.resolve([]);
      const photosQuery = photoIds.length
        ? Photo.find({ _id: { $in: photoIds } }).select("_id file_name user_id").lean().exec()
        : Promise.resolve([]);

      Promise.all([usersQuery, photosQuery])
        .then(function ([users, photos]) {
          const userMap = {};
          (users || []).forEach((u) => {
            userMap[String(u._id)] = { _id: u._id, first_name: u.first_name, last_name: u.last_name };
          });
          const photoMap = {};
          (photos || []).forEach((p) => {
            photoMap[String(p._id)] = { _id: p._id, file_name: p.file_name, user_id: p.user_id };
          });

          response.status(200).send(
            list.map((a) => ({
              _id: a._id,
              type: a.type,
              date_time: a.date_time,
              user: userMap[String(a.user_id)] || null,
              photo: a.photo_id ? photoMap[String(a.photo_id)] || null : null,
            }))
          );
        })
        .catch(function (joinErr) {
          response.status(500).send(JSON.stringify(joinErr));
        });
    });
});

/**
 * GET /activities/lastByUser
 * Returns each user's most recent activity.
 */
app.get("/activities/lastByUser", function (request, response) {
  Activity.aggregate([
    { $sort: { date_time: -1 } },
    { $group: { _id: "$user_id", activity: { $first: "$$ROOT" } } },
  ])
    .then(function (rows) {
      const list = rows || [];
      const userIds = list.map((r) => r._id);
      const photoIds = list
        .map((r) => r.activity && r.activity.photo_id)
        .filter(Boolean);

      const usersQuery = userIds.length
        ? User.find({ _id: { $in: userIds } }).select("_id first_name last_name").lean().exec()
        : Promise.resolve([]);
      const photosQuery = photoIds.length
        ? Photo.find({ _id: { $in: photoIds } }).select("_id file_name").lean().exec()
        : Promise.resolve([]);

      return Promise.all([usersQuery, photosQuery]).then(function ([users, photos]) {
        const userMap = {};
        (users || []).forEach((u) => {
          userMap[String(u._id)] = { _id: u._id, first_name: u.first_name, last_name: u.last_name };
        });
        const photoMap = {};
        (photos || []).forEach((p) => {
          photoMap[String(p._id)] = { _id: p._id, file_name: p.file_name };
        });

        response.status(200).send(
          list.map((r) => ({
            user: userMap[String(r._id)] || null,
            activity: {
              type: r.activity.type,
              date_time: r.activity.date_time,
              photo: r.activity.photo_id ? photoMap[String(r.activity.photo_id)] || null : null,
            },
          }))
        );
      });
    })
    .catch(function (err) {
      response.status(500).send(JSON.stringify(err));
    });
});

/**
 * GET /photosExtraOfUser/:id
 * Returns per-photo extras (likes, favorite, visibility, tags) for visible photos.
 */
app.get("/photosExtraOfUser/:id", function (request, response) {
  const ownerId = request.params.id;
  const viewerId = getSessionUserId(request);
  if (!isValidObjectId(ownerId)) {
    response.status(400).send("Invalid user id");
    return;
  }

  Promise.all([
    User.findById(ownerId).select("_id").lean().exec(),
    User.findById(viewerId).select("_id favorites").lean().exec(),
  ])
    .then(function ([owner, viewer]) {
      if (!owner) {
        response.status(400).send("User not found");
        return null;
      }
      const favorites = new Set(
        (viewer && Array.isArray(viewer.favorites) ? viewer.favorites : []).map(String)
      );
      return Photo.find(getVisiblePhotosOfUserQuery(ownerId, viewerId))
        .select("_id user_id likes sharing_list_specified sharing_list tags")
        .lean()
        .exec()
        .then(function (photos) {
          const list = photos || [];
          const taggedUserIds = new Set();
          list.forEach((p) => {
            (p.tags || []).forEach((t) => {
              if (t && t.user_id) {
                taggedUserIds.add(String(t.user_id));
              }
            });
          });

          const taggedUsersQuery = taggedUserIds.size
            ? User.find({ _id: { $in: Array.from(taggedUserIds) } })
                .select("_id first_name last_name")
                .lean()
                .exec()
            : Promise.resolve([]);

          return taggedUsersQuery.then(function (taggedUsers) {
            const taggedUserMap = {};
            (taggedUsers || []).forEach((u) => {
              taggedUserMap[String(u._id)] = { _id: u._id, first_name: u.first_name, last_name: u.last_name };
            });

            response.status(200).send(
              list.map((p) => ({
                photo_id: p._id,
                likesCount: Array.isArray(p.likes) ? p.likes.length : 0,
                liked: Array.isArray(p.likes) ? p.likes.map(String).includes(String(viewerId)) : false,
                favorited: favorites.has(String(p._id)),
                sharing_list_specified: !!p.sharing_list_specified,
                sharing_list: Array.isArray(p.sharing_list) ? p.sharing_list : [],
                tags: (p.tags || []).map((t) => ({
                  _id: t._id,
                  user: taggedUserMap[String(t.user_id)] || null,
                  x: t.x,
                  y: t.y,
                  width: t.width,
                  height: t.height,
                })),
              }))
            );
            return null;
          });
        });
    })
    .catch(function (err) {
      response.status(500).send(JSON.stringify(err));
    });
});

/**
 * POST /photos/:photo_id/like
 * Toggle like/unlike on a photo.
 */
app.post("/photos/:photo_id/like", function (request, response) {
  const photoId = request.params.photo_id;
  const userId = getSessionUserId(request);
  if (!isValidObjectId(photoId)) {
    response.status(400).send("Invalid photo id");
    return;
  }

  Photo.findById(photoId)
    .exec(function (err, photo) {
      if (err) {
        response.status(500).send(JSON.stringify(err));
        return;
      }
      if (!photo) {
        response.status(400).send("Photo not found");
        return;
      }
      if (!canViewerSeePhoto(photo, userId)) {
        response.sendStatus(401);
        return;
      }

      const likedAlready = Array.isArray(photo.likes)
        ? photo.likes.map(String).includes(String(userId))
        : false;

      const update = likedAlready
        ? { $pull: { likes: userId } }
        : { $addToSet: { likes: userId } };

      Photo.updateOne({ _id: photoId }, update)
        .then(function () {
          return Photo.findById(photoId).select("_id likes").lean().exec();
        })
        .then(function (updated) {
          const likesCount = updated && Array.isArray(updated.likes) ? updated.likes.length : 0;
          const liked = updated && Array.isArray(updated.likes)
            ? updated.likes.map(String).includes(String(userId))
            : false;
          logActivity(liked ? "PHOTO_LIKE" : "PHOTO_UNLIKE", userId, { photo_id: photoId });
          response.status(200).send({ likesCount, liked });
        })
        .catch(function (updateErr) {
          response.status(500).send(JSON.stringify(updateErr));
        });
    });
});

/**
 * Favorites APIs.
 */
app.get("/favorites", function (request, response) {
  const userId = getSessionUserId(request);
  User.findById(userId)
    .select("_id favorites")
    .lean()
    .exec(function (err, user) {
      if (err) {
        response.status(500).send(JSON.stringify(err));
        return;
      }
      const favIds = user && Array.isArray(user.favorites) ? user.favorites : [];
      if (favIds.length === 0) {
        response.status(200).send([]);
        return;
      }
      Photo.find({ _id: { $in: favIds } })
        .select("_id file_name date_time user_id sharing_list_specified sharing_list")
        .lean()
        .exec(function (pErr, photos) {
          if (pErr) {
            response.status(500).send(JSON.stringify(pErr));
            return;
          }
          const visible = (photos || []).filter((p) => canViewerSeePhoto(p, userId));
          response.status(200).send(visible);
        });
    });
});

app.post("/favorites/:photo_id", function (request, response) {
  const userId = getSessionUserId(request);
  const photoId = request.params.photo_id;
  if (!isValidObjectId(photoId)) {
    response.status(400).send("Invalid photo id");
    return;
  }
  Photo.findById(photoId)
    .lean()
    .exec(function (err, photo) {
      if (err) {
        response.status(500).send(JSON.stringify(err));
        return;
      }
      if (!photo) {
        response.status(400).send("Photo not found");
        return;
      }
      if (!canViewerSeePhoto(photo, userId)) {
        response.sendStatus(401);
        return;
      }
      User.updateOne({ _id: userId }, { $addToSet: { favorites: photoId } })
        .then(function () {
          logActivity("FAVORITE_ADD", userId, { photo_id: photoId });
          response.sendStatus(200);
        })
        .catch(function (uErr) {
          response.status(500).send(JSON.stringify(uErr));
        });
    });
});

app.delete("/favorites/:photo_id", function (request, response) {
  const userId = getSessionUserId(request);
  const photoId = request.params.photo_id;
  if (!isValidObjectId(photoId)) {
    response.status(400).send("Invalid photo id");
    return;
  }
  User.updateOne({ _id: userId }, { $pull: { favorites: photoId } })
    .then(function () {
      logActivity("FAVORITE_REMOVE", userId, { photo_id: photoId });
      response.sendStatus(200);
    })
    .catch(function (err) {
      response.status(500).send(JSON.stringify(err));
    });
});

/**
 * Delete photo (owner only).
 */
app.delete("/photos/:photo_id", function (request, response) {
  const userId = getSessionUserId(request);
  const photoId = request.params.photo_id;
  if (!isValidObjectId(photoId)) {
    response.status(400).send("Invalid photo id");
    return;
  }
  Photo.findById(photoId)
    .exec(function (err, photo) {
      if (err) {
        response.status(500).send(JSON.stringify(err));
        return;
      }
      if (!photo) {
        response.status(400).send("Photo not found");
        return;
      }
      if (String(photo.user_id) !== String(userId)) {
        response.sendStatus(401);
        return;
      }
      const filename = photo.file_name;
      Photo.deleteOne({ _id: photoId })
        .then(function () {
          // Remove from everyone’s favorites.
          return User.updateMany({}, { $pull: { favorites: photoId } }).exec();
        })
        .then(function () {
          if (filename) {
            fs.unlink(path.join(__dirname, "images", filename), function () {
              // Ignore file delete errors.
            });
          }
          logActivity("PHOTO_DELETE", userId, { photo_id: photoId });
          response.sendStatus(200);
        })
        .catch(function (delErr) {
          response.status(500).send(JSON.stringify(delErr));
        });
    });
});

/**
 * Delete comment (author only). Comments are embedded in photos.
 */
app.delete("/comments/:photo_id/:comment_id", function (request, response) {
  const userId = getSessionUserId(request);
  const photoId = request.params.photo_id;
  const commentId = request.params.comment_id;
  if (!isValidObjectId(photoId) || !isValidObjectId(commentId)) {
    response.status(400).send("Invalid id");
    return;
  }

  Photo.findById(photoId)
    .exec(function (err, photo) {
      if (err) {
        response.status(500).send(JSON.stringify(err));
        return;
      }
      if (!photo) {
        response.status(400).send("Photo not found");
        return;
      }
      if (!canViewerSeePhoto(photo, userId)) {
        response.sendStatus(401);
        return;
      }
      const comment = (photo.comments || []).id(commentId);
      if (!comment) {
        response.status(400).send("Comment not found");
        return;
      }
      if (String(comment.user_id) !== String(userId)) {
        response.sendStatus(401);
        return;
      }
      comment.remove();
      photo.save(function (saveErr) {
        if (saveErr) {
          response.status(500).send(JSON.stringify(saveErr));
          return;
        }
        logActivity("COMMENT_DELETE", userId, { photo_id: photoId, comment_id: commentId });
        response.sendStatus(200);
      });
    });
});

/**
 * Delete current user's account.
 */
app.delete("/user/me", function (request, response) {
  const userId = getSessionUserId(request);

  Promise.all([
    // Delete user's photos.
    Photo.find({ user_id: userId }).select("_id file_name").lean().exec(),
    // Remove user's comments from others.
    Photo.updateMany({}, { $pull: { comments: { user_id: userId } } }).exec(),
    // Remove user from likes/sharing lists.
    Photo.updateMany({}, { $pull: { likes: userId, sharing_list: userId, "comments.$[].mentions": userId } }).exec().catch(() => null),
    // Remove user from favorites lists.
    User.updateMany({}, { $pull: { favorites: { $in: [] } } }).exec().catch(() => null),
  ])
    .then(function ([ownPhotos]) {
      // Remove user from all favorites and likes/sharing_lists/tags.
      return Promise.all([
        User.updateMany({}, { $pull: { favorites: { $in: (ownPhotos || []).map((p) => p._id) } } }).exec(),
        Photo.updateMany({}, { $pull: { likes: userId, sharing_list: userId, tags: { user_id: userId } } }).exec(),
      ]).then(function () {
        return ownPhotos || [];
      });
    })
    .then(function (ownPhotos) {
      // Delete photo docs and image files.
      const photoIds = (ownPhotos || []).map((p) => p._id);
      const filenames = (ownPhotos || []).map((p) => p.file_name).filter(Boolean);
      const deletePhotos = photoIds.length ? Photo.deleteMany({ _id: { $in: photoIds } }).exec() : Promise.resolve();
      filenames.forEach((fn) => {
        fs.unlink(path.join(__dirname, "images", fn), function () {
          // ignore
        });
      });
      return deletePhotos;
    })
    .then(function () {
      return Promise.all([
        Activity.deleteMany({ user_id: userId }).exec(),
        User.deleteOne({ _id: userId }).exec(),
      ]);
    })
    .then(function () {
      logActivity("USER_DELETE", userId);
      request.session.destroy(function () {
        response.sendStatus(200);
      });
    })
    .catch(function (err) {
      response.status(500).send(JSON.stringify(err));
    });
});

/**
 * Tagging APIs.
 */
app.post("/photos/:photo_id/tags", function (request, response) {
  const userId = getSessionUserId(request);
  const photoId = request.params.photo_id;
  const body = request.body || {};
  if (!isValidObjectId(photoId) || !isValidObjectId(body.user_id)) {
    response.status(400).send("Invalid id");
    return;
  }
  const x = Number(body.x);
  const y = Number(body.y);
  const width = Number(body.width);
  const height = Number(body.height);
  const valid = [x, y, width, height].every((n) => Number.isFinite(n));
  if (!valid || x < 0 || y < 0 || width <= 0 || height <= 0 || x + width > 1.000001 || y + height > 1.000001) {
    response.status(400).send("Invalid rectangle");
    return;
  }

  Photo.findById(photoId)
    .exec(function (err, photo) {
      if (err) {
        response.status(500).send(JSON.stringify(err));
        return;
      }
      if (!photo) {
        response.status(400).send("Photo not found");
        return;
      }
      if (!canViewerSeePhoto(photo, userId)) {
        response.sendStatus(401);
        return;
      }

      User.findById(body.user_id)
        .select("_id")
        .lean()
        .exec(function (uErr, taggedUser) {
          if (uErr) {
            response.status(500).send(JSON.stringify(uErr));
            return;
          }
          if (!taggedUser) {
            response.status(400).send("Tagged user not found");
            return;
          }

          photo.tags = photo.tags || [];
          photo.tags.push({ user_id: body.user_id, x, y, width, height });
          photo.save(function (saveErr) {
            if (saveErr) {
              response.status(500).send(JSON.stringify(saveErr));
              return;
            }
            logActivity("PHOTO_TAG", userId, { photo_id: photoId, tagged_user_id: body.user_id });
            response.sendStatus(200);
          });
        });
    });
});

/**
 * URL /photosOfUser/:id - Returns the Photos for User (id).
 */
app.get("/photosOfUser/:id", function (request, response) {
  const id = request.params.id;
  const viewerId = getSessionUserId(request);
  if (!isValidObjectId(id)) {
    response.status(400).send("Invalid user id");
    return;
  }

  const userQuery = User.findById(id).select("_id").lean().exec();
  const photosQuery = Photo.find(getVisiblePhotosOfUserQuery(id, viewerId))
    .select("_id user_id file_name date_time comments likes")
    .lean()
    .exec();

  Promise.all([userQuery, photosQuery])
    .then(function ([userExists, photos]) {
      if (!userExists) {
        response.status(400).send("User not found");
        return null;
      }

      const commentUserIdStrings = new Set();
      photos.forEach(function (photo) {
        const comments = Array.isArray(photo.comments) ? photo.comments : [];
        comments.forEach(function (comment) {
          if (comment && comment.user_id) {
            commentUserIdStrings.add(String(comment.user_id));
          }
        });
      });

      const userIds = Array.from(commentUserIdStrings);
      const usersQuery = userIds.length
        ? User.find({ _id: { $in: userIds } })
            .select("_id first_name last_name")
            .lean()
            .exec()
        : Promise.resolve([]);

      return usersQuery.then(function (users) {
        const userMap = {};
        users.forEach(function (u) {
          userMap[String(u._id)] = {
            _id: u._id,
            first_name: u.first_name,
            last_name: u.last_name,
          };
        });

        const sortedPhotos = photos
          .slice()
          .sort(function (a, b) {
            const aLikes = Array.isArray(a.likes) ? a.likes.length : 0;
            const bLikes = Array.isArray(b.likes) ? b.likes.length : 0;
            if (bLikes !== aLikes) {
              return bLikes - aLikes;
            }
            return new Date(b.date_time).valueOf() - new Date(a.date_time).valueOf();
          });

        const apiPhotos = sortedPhotos.map(function (photo) {
          const comments = Array.isArray(photo.comments) ? photo.comments : [];
          return {
            _id: photo._id,
            user_id: photo.user_id,
            file_name: photo.file_name,
            date_time: photo.date_time,
            comments: comments.map(function (comment) {
              return {
                comment: comment.comment,
                date_time: comment.date_time,
                _id: comment._id,
                user: userMap[String(comment.user_id)] || null,
              };
            }),
          };
        });

        response.status(200).send(apiPhotos);
        return null;
      });
    })
    .catch(function (err) {
      console.error("Error in /photosOfUser/:id:", err);
      response.status(500).send(JSON.stringify(err));
    });
});

const server = app.listen(3000, function () {
  const port = server.address().port;
  console.log(
    "Listening at http://localhost:" +
      port +
      " exporting the directory " +
      __dirname
  );
});
