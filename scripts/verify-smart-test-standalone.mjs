{
  "rewrites": [
    {
      "source": "/",
      "has": [
        {
          "type": "host",
          "value": "smart-test-teacher.vercel.app"
        }
      ],
      "destination": "/teacher.html"
    },
    {
      "source": "/",
      "destination": "/index.html"
    },
    {
      "source": "/student",
      "destination": "/student.html"
    },
    {
      "source": "/student/",
      "destination": "/student.html"
    },
    {
      "source": "/teacher",
      "destination": "/teacher.html"
    },
    {
      "source": "/teacher/",
      "destination": "/teacher.html"
    },
    {
      "source": "/admin",
      "destination": "/admin.html"
    },
    {
      "source": "/admin/",
      "destination": "/admin.html"
    },
    {
      "source": "/parent",
      "destination": "/parent.html"
    },
    {
      "source": "/parent/",
      "destination": "/parent.html"
    }
  ]
}