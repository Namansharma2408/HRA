# PeopleDesk

PeopleDesk is a demo HR portal for a small or medium-sized Indian business. HR can manage employees, attendance, leave, illustrative payroll and reports. Employees clock in, request leave and view their pay statements. Managers approve leave for their direct reports.

It is a working demo, not a production HR system. All people and figures are fictional, everything is stored in your browser, and there is no login or server.

**Contents:** [Run it](#run-it) · [Try it in five minutes](#try-it-in-five-minutes) · [Features](#features) · [Roles and access](#roles-and-access) · [How it works](#how-it-works) · [Project scope](#project-scope) · [Security](#security-limitations)

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
npm start       # serve the production build
npm run lint
```

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Aceternity UI, Motion and Lucide icons.

## Try it in five minutes

The app opens as Priya Nair (HR). Switch person from the avatar menu or **Settings**.

| Role | People |
|---|---|
| Admin | Aarav Mehta |
| HR | Priya Nair (default) |
| Manager | Rohan Kapoor (Engineering), Neha Kulkarni (Finance) |
| Employee | Ananya Iyer, Kabir Singh and eight others |

1. Switch to **Kabir Singh**, clock in on the dashboard, then request leave under **Leaves**.
2. Switch to **Rohan Kapoor**, Kabir's manager, and approve the request.
3. Switch back to **Kabir** to see the new balance and the notification.
4. Switch to **Priya Nair**, open **Payroll**, generate this month's drafts and approve one.
5. Switch to **Aarav Mehta** and choose **Settings > Reset demo data** to start again.

## Features

### Dashboard (`/`)

- **Admin, HR and managers** see active headcount, people clocked in today, people on leave today and pending leave requests. Below are attendance for the last five scheduled workdays, the pending leave list and the five latest activities. Managers see figures for their direct reports only.
- **Employees** see their latest approved pay statement, leave balances and quick links.
- Everyone can clock in and out here.

### Employees (`/employees`)

- Search by name, email or employee ID, and filter by department and status.
- Open a person to see employment details, recent attendance and leave history. Salary is shown to HR and Admin only.
- HR and Admin can add, edit and archive people. IDs such as `EMP-015` are assigned automatically.
- The form rejects duplicate emails, invalid dates, negative salaries, self-management and circular reporting lines.
- Archiving keeps a person's history and cancels their pending requests. It is blocked while they still have active direct reports, and it cannot be undone.

### Organization (`/organization`)

- Lists departments with active headcount, designations and the reporting tree.
- HR and Admin can add and rename departments and designations. These lists feed the employee form.
- A department can be archived only when no active employee belongs to it.

### Attendance (`/attendance`)

- Clock in once and out once per day.
- View records by day or month, and filter by employee and status.
- Request a correction with proposed times and a reason. If HR or Admin approves it, the times are written to the attendance record.
- HR and Admin can add or edit records for other people. Future times are rejected.

| Status | Meaning |
|---|---|
| Present | Clocked in and out |
| In progress | Clocked in, not yet out |
| On leave | Approved leave covers the day |
| Holiday / Weekend | Not a working day, and no clock-in |
| Unrecorded | Working day today, no clock-in yet |
| Absent | Past working day with no record |

A clock-in takes priority over the other statuses. Absence never reduces pay automatically.

### Leave (`/leaves`)

- Default yearly entitlements are Casual 12, Sick 10 and Earned 15 days. Unpaid leave has no limit. These are demo values, not legal entitlements.
- The request form shows the number of working days, or the reason the request is not allowed, as you fill it in.
- Requests can be filtered by status, type and employee. A calendar shows approved leave and holidays.
- A request moves from **Pending** to **Approved**, **Rejected** or **Cancelled**. Rejection needs a reason, and only the person who made a pending request can cancel it.

### Payroll (`/payroll`)

- HR and Admin choose a month and generate a draft for everyone employed in it, then edit bonuses and deductions and approve each statement.
- **Generate / refresh drafts** recalculates existing drafts and keeps their bonuses and deductions. Approved statements are never changed.
- If salary, leave or holidays change after a draft is made, approval is blocked until the draft is refreshed.
- Managers and employees see only their own approved statements.
- Any statement can be printed or saved as a PDF through the browser. Each is marked as a fictional estimate.

### Reports (`/reports`)

- Filter by month and department to see headcount, attendance, approved leave by type and payroll estimates.
- Export the per-employee summary as CSV. It follows the current filters and leaves out salary and email.
- For managers and employees, payroll figures cover only their own approved statement.

### Settings (`/settings`)

- Everyone can switch demo identity.
- HR and Admin can edit the company name, holidays and paid leave entitlements. An entitlement cannot be set below what someone has already used or reserved.
- Admin can reset all demo data.

### My profile (`/profile`)

Everyone can edit their own name and phone number, and view their employment details, recent attendance and recent activity.

### Notifications

The bell shows new leave and correction requests to approvers, and decisions and approved statements to the person concerned. Each item links to the relevant page. No emails are sent.

## Roles and access

| Action | Admin | HR | Manager | Employee |
|---|---|---|---|---|
| Employee directory | All | All | Direct reports | No access; uses My profile |
| Add, edit, archive employees | Yes | Yes | No | No |
| Grant or remove the Admin role, archive an Admin | Yes | No | No | No |
| View organization | All | All | Own team | No |
| Edit departments and designations | Yes | Yes | No | No |
| View attendance and leave | All | All | Self and direct reports | Self |
| Clock in/out, request corrections and leave | Self | Self | Self | Self |
| Edit attendance, decide corrections | Others only | Others only | No | No |
| Approve or reject leave | Others only | Others only | Direct reports | No |
| Prepare and approve payroll | Yes | Yes | No | No |
| View pay statements | All | All | Own approved | Own approved |
| Reports | All | All | Self and direct reports | Self |
| Company, holiday and leave settings | Yes | Yes | No | No |
| Reset demo data | Yes | No | No | No |

Nobody can approve their own leave or attendance correction, change their own role or archive themselves.

## How it works

### Data flow

1. On first load, `lib/seed.ts` creates 14 fictional employees with attendance, leave and payroll dated relative to today.
2. `lib/store.ts` holds all data in one object and saves it to `localStorage` under `peopledesk-demo-v1`. Every page reads from this store, so totals are always calculated from current records.
3. A page changes data by calling a function in `actions`. It checks the role and the rules, then either saves the change or returns an error message to show.
4. Most changes also add an activity entry, and requests and decisions create notifications.

Other open tabs update automatically. If the saved data cannot be read, the app loads fresh sample data and tells you. You can also reset by deleting the `localStorage` key and reloading.

### Leave rules

- Only Monday to Friday counts, excluding company holidays.
- Available days = entitlement − approved days − pending days.
- A request must contain a working day, stay within one calendar year, not overlap another pending or approved request, and fit the available balance if it is paid leave.
- The working dates are saved with the request, so later holiday changes do not alter past leave.
- The balance is checked again at approval.

### Payroll calculation

```text
gross             = monthly base + monthly allowance
unpaid adjustment = gross × approved unpaid leave days ÷ scheduled working days in the month
net estimate      = gross + bonus − manual deductions − unpaid adjustment
```

For example, ₹60,000 gross with 20 scheduled days, 1 unpaid day, a ₹2,000 bonus and ₹500 in deductions gives ₹58,500. Amounts are stored in whole paise, and a negative net is rejected. People who join or leave mid-month get the full month's gross.

### Report attendance

Attendance % = recorded days ÷ expected days. Expected days are working days up to today while the person was employed, excluding approved leave. Clock-ins on any other day are listed as extra days and do not affect the percentage.

### Dates and time

All dates use Asia/Kolkata. The working week is fixed to Monday to Friday, and overnight shifts are not supported.

### Code layout

| Path | Contents |
|---|---|
| `app/(portal)/` | One folder per page, plus the shared layout |
| `components/layout/` | Sidebar navigation, top bar, notifications, identity menu |
| `components/hr/` | Feature components such as dialogs, calendar and charts |
| `components/ui/` | Shared controls and the Aceternity components |
| `lib/types.ts` | Data types |
| `lib/domain.ts` | Date, attendance, leave, payroll and CSV rules |
| `lib/permissions.ts` | Who can see and do what |
| `lib/store.ts` | Saved data and all actions |
| `lib/reports.ts` | Report totals and CSV rows |
| `lib/seed.ts` | Sample data |

The Sidebar and Background Gradient are adapted from Aceternity UI. The sidebar opens with a button rather than on hover, and the gradient uses the app's indigo colours.

## Project scope

**Included:** the nine pages above, role-based views, browser storage, notifications, CSV export, printable statements, and desktop and mobile layouts.

**Not included yet:**

- Recruitment: job posts, candidates, interviews
- Onboarding and offboarding
- Performance reviews, expenses and asset tracking
- Shift scheduling and email notifications
- Statutory payroll (income tax, PF, ESI), bank details and real payments
- Restoring archived employees or departments
- Automated tests

**Needed before real use:** a database and server, real authentication, permission checks on the server, separation of data between companies, audit logs, backups, privacy and retention controls, and a payroll engine reviewed by qualified professionals.

## Security limitations

Switching identity is not a login. Permission checks run only in the browser and can be bypassed, and saved data is unencrypted and readable by anyone using that browser. Do not enter real employee information. Pay statements are not legally valid payslips.
