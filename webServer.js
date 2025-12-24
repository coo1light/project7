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
      response.status(200).send({
        _id: user._id,
        first_name: user.first_name,
        last_name: user.last_name,
        login_name: user.login_name,
      });
    });
});

/**
 * POST /admin/logout
 * Clears session state.
 */
app.post("/admin/logout", function (request, response) {
  if (!getSessionUserId(request)) {
    response.status(400).send("Not logged in");
    return;
  }

  request.session.destroy(function (err) {
    if (err) {
      console.error("Error in /admin/logout:", err);
      response.status(500).send(JSON.stringify(err));
      return;
    }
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

      photo.comments = photo.comments || [];
      photo.comments.push({
        comment: commentText,
        user_id: userId,
        date_time: new Date(),
      });

      photo.save(function (saveErr) {
        if (saveErr) {
          console.error("Error saving comment:", saveErr);
          response.status(500).send(JSON.stringify(saveErr));
          return;
        }
        response.sendStatus(200);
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

      Photo.create({
        file_name: filename,
        date_time: new Date(),
        user_id: userId,
        comments: [],
      })
        .then(function (photoObj) {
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
      })
        .then(function (userObj) {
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
 * URL /photosOfUser/:id - Returns the Photos for User (id).
 */
app.get("/photosOfUser/:id", function (request, response) {
  const id = request.params.id;
  if (!isValidObjectId(id)) {
    response.status(400).send("Invalid user id");
    return;
  }

  const userQuery = User.findById(id).select("_id").lean().exec();
  const photosQuery = Photo.find({ user_id: id })
    .select("_id user_id file_name date_time comments")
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

        const apiPhotos = photos.map(function (photo) {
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
