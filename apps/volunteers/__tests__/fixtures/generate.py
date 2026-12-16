"""Record what the Django prototype's logic returns, for the TypeScript port to match.

All inputs here are invented. Run it in a throwaway container built from the
prototype's image, with the prototype mounted read-only and no network:

    docker run --rm -i --network none -e DATA_DIR=/tmp/data -e PYTHONDONTWRITEBYTECODE=1 \
      -v ~/sdfwa_volunteers:/proto:ro -w /proto --entrypoint python \
      sdfwa_volunteers-web - < generate.py > prototype.json
"""
import datetime
import json
import os
import random
import sys

sys.path.insert(0, "/proto")
os.environ.pop("POSTGRES_HOST", None)  # always a temporary SQLite file, never the real database
os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"

import django

django.setup()

from django.core.management import call_command

from registry import grouping, hours, skills
from registry.models import Assignment, Member, Role, Skill
from registry.people_views import _candidates

TITLES = [
    "Area Steward - Lathes", "Lead Area Steward", "CNC SIG Leader", "Signs", "Instructor - Joinery",
    "Head Instructor", "TA Turning", "Data Entry", "Mentor Coordinator", "Bandsaw Tool Lead",
    "Maintenance Crew", "Mortise Jig Builder", "Blast Gate Checks", "Education Director",
    "Director of Education", "Class Promotion", "ProClass Admin", "Reference Manual Editor",
    "Eye Opener Coffee", "Holiday Gift Build", "HGS Sales", "Community Outreach", "General Meeting Setup",
    "Special Projects", "Online Fulfillment", "Cleaning Crew", "Recycling", "HOST", "Hostess", "Safety Officer",
    "Shift Supervisor", "Badge Printing", "Volunteer Shift Planner", "Membership Desk", "Volunteer Assistant",
    "Admissions", "Provisional Members", "Marketing Lead", "Social Media", "Newsletter Writer", "Graphic Artist",
    "Photographer", "Video Editor", "Web Manager", "SEO", "Email Blasts", "Mailing List", "Bulletin Board",
    "Promoting Events", "Media Relations", "Sponsor Relations", "Event Calendar", "Administrator", "Financier",
    "Legal Advisor", "Librarian", "Mail Handling", "Lost and Found", "Label Maker", "Shop Log",
    "Shop Assignments", "Consumables Buyer", "Where Is It Guide", "Shop Projects", "IT Support", "Digital Signage",
    "Automation", "Robotics", "Inventory System", "AV Technician", "Split Duties", "Treasurer", "", "  ",
    "TA–Finishing", "ta/carving", "HOST\ttrainer",
]

TIME_COMMITMENTS = [
    "", "Variable, on call as needed", "2-4 hours/ month", "1 hr/week", "4 hours/month", "4 hours", "10+ hours per month",
    "2 to 3 hrs weekly", "2 – 4 hours a week", "1.5 hours per week", "3 h per month", "3h/mo", "8 hours per quarter",
    "10 hours per year", "12 hrs annually", "20 hours/yr", "1 hour every 8 months", "3 hours every 8 weeks",
    "4 hours every 2 weeks", "6 hours every 3 months", "5 HOURS / WK", "2 hours per mth", "month of 5 hours",
    "once a week, 3 hours", "one hour per week", "2 hours per moon", "2.5-3.5 hours weekly or monthly",
    "4 hours per month, more each quarter", "3 hours quarterly", "1 hour every week", "2 hours / shift, 2 shifts / month",
    "0 hours/month", "40-50 hrs/month", "half an hour a month", "5 hopes a month",
]
for quarter_hours in range(1, 49):
    amount = f"{quarter_hours / 4:g}"
    TIME_COMMITMENTS += [f"{amount} hours per {p}" for p in ("week", "month", "quarter", "year")]
    TIME_COMMITMENTS += [f"{amount} hours every {n} {p}s" for n in range(1, 25) for p in ("month", "week")]

ROLE_TEXTS = [[t, ""] for t in TITLES] + [
    ["Crosscut Sled Builder", "Builds jigs for the table saw."],
    ["Router Coach", "Teach router basics; keep bits sharpened."],
    ["Helper", "Cabinets, work benches and workbenches."],
    ["Helper", "Runs the Shapeoko and VCarve files for the CNC."],
    ["Helper", "Hand planes, chisels and finishing in the spray booth."],
    ["Helper", "Empties dust bins. Checks the fire extinguisher."],
    ["Helper", "Draft documentation; design signs and layouts."],
    ["Helper", "Keeps the budget and the bookkeeping. Oversees storage."],
    ["Helper", "It is easy."],
    [None, None],
]


def ranking_cases():
    """Random small clubs ranked by the prototype's own database query."""
    rng = random.Random(7)
    call_command("migrate", verbosity=0)
    cases = []
    for _ in range(40):
        for model in (Assignment, Member, Role, Skill):
            model.objects.all().delete()
        pool = [Skill.objects.create(name=n) for n in ("CNC", "Laser", "Router", "Safety", "table saws", "Épée")]
        roles = [Role.objects.create(title=f"Role {i}") for i in range(4)]
        target = roles[0]
        target.skills.set(rng.sample(pool, rng.randint(0, 4)))
        members = []
        for i in range(12):
            m = Member.objects.create(
                member_id=100001 + i, first_name=rng.choice(["Alex", "Blake", "alex", ""]),
                last_name=rng.choice(["Ash", "Birch", "Élan", ""]), in_member_list=rng.random() > 0.15,
            )
            m.skills.set(rng.sample(pool, rng.randint(0, 3)))
            m.interested_in.set(rng.sample(pool, rng.randint(0, 3)))
            for r in rng.sample(roles, rng.randint(0, 2)):
                ended = datetime.date(2026, 1, 31) if rng.random() < 0.4 else None
                Assignment.objects.create(member=m, role=r, end_date=ended)
            members.append(m)
        # Members the prototype ranks identically come back in no defined order, so keep one of each.
        seen, kept = set(), []
        for m in members:
            if str(m) not in seen:
                seen.add(str(m))
                kept.append(m)
            else:
                m.assignments.all().delete()
                m.delete()
        limit = rng.choice([None, 3, 5])
        cases.append({
            "wanted": [s.name for s in target.skills.all()],
            "holders": [str(a.member.member_id) for a in target.assignments.filter(end_date__isnull=True)],
            "members": [{
                "memberId": str(m.member_id), "name": str(m), "current": m.in_member_list,
                "skills": [s.name for s in m.skills.all()], "interests": [s.name for s in m.interested_in.all()],
                "activeRoles": m.assignments.filter(end_date__isnull=True).count(),
            } for m in kept],
            "limit": limit,
            "expected": [{
                "memberId": str(c["member"].member_id), "has": c["has"], "likes": c["likes"],
                "score": c["score"], "activeRoles": c["roles"],
            } for c in _candidates(target, limit)],
        })
    return cases


def estimate(text):
    value = hours.estimate_hours_per_month(text)
    return None if value is None else str(value)


days = [datetime.date(2026, 12, 16), datetime.date(2026, 1, 1), datetime.date(2024, 2, 29)]
json.dump({
    "groups": grouping.GROUPS,
    "grouping": [[t, grouping.suggest(t)] for t in TITLES],
    "estimates": [[t, estimate(t)] for t in TIME_COMMITMENTS],
    "monthBounds": [
        [y, m, *(d.isoformat() for d in hours.month_bounds(y, m))]
        for y in (2000, 2023, 2024, 2100) for m in range(1, 13)
    ],
    "monthsBack": [[n, d.isoformat(), hours.months_back(n, d)] for d in days for n in (0, 1, 3, 12, 14)],
    "skillNames": skills.SEED,
    "skills": [[t, skills.suggest(*t)] for t in ROLE_TEXTS],
    "ranking": ranking_cases(),
}, sys.stdout, ensure_ascii=False, separators=(",", ":"))
