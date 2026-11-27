import 'package:flutter/material.dart';
import '../models/models.dart';
import '../theme.dart';

/// B2 Studio building blocks shared by the Android screens (PROD-005 revision 5).

const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const _weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

DateTime _parse(String iso) => DateTime.utc(int.parse(iso.substring(0, 4)), int.parse(iso.substring(5, 7)), int.parse(iso.substring(8, 10)));

int daysBetween(String fromIso, String toIso) => _parse(toIso).difference(_parse(fromIso)).inDays;

bool isLate(TaskItem task, String today) =>
    task.dueDate != null && task.dueDate!.compareTo(today) < 0 && workflowStatus(task.status) != 'Done' && !task.archived;

/// "Today", "Tomorrow", "3 days late", "Sat 28", or "Dec 4" relative to today.
String dueLabel(TaskItem task, String today) {
  final due = task.dueDate;
  if (due == null) return 'No date';
  final diff = daysBetween(today, due);
  if (diff < 0 && workflowStatus(task.status) != 'Done') return '${-diff} day${diff == -1 ? '' : 's'} late';
  if (diff == 0) return 'Today';
  if (diff == 1) return 'Tomorrow';
  final date = _parse(due);
  if (diff > 1 && diff < 7) return '${_weekdays[date.weekday - 1]} ${date.day}';
  return '${_months[date.month - 1]} ${date.day}';
}

Color statusColor(String status) {
  switch (workflowStatus(status)) {
    case 'In progress':
      return AppColors.ink;
    case 'In review':
      return AppColors.primary;
    case 'Done':
      return AppColors.success;
    default:
      return AppColors.neutralBg;
  }
}

Color onStatusColor(String status) => workflowStatus(status) == 'To do' ? AppColors.ink : Colors.white;

/// A task key with one sharp corner, such as DG-42.
class KeyTag extends StatelessWidget {
  final String text;
  final Color color;
  const KeyTag(this.text, {super.key, this.color = AppColors.primary});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color,
        borderRadius: const BorderRadius.only(
          topLeft: Radius.circular(10),
          topRight: Radius.circular(10),
          bottomRight: Radius.circular(10),
          bottomLeft: Radius.circular(3),
        ),
      ),
      child: Text(text, style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700)),
    );
  }
}

class BlockedTag extends StatelessWidget {
  const BlockedTag({super.key});

  @override
  Widget build(BuildContext context) => const KeyTag('Blocked', color: AppColors.lateStrong);
}

/// A rounded status band that heads a group of tasks.
class StatusBand extends StatelessWidget {
  final String status;
  final int count;
  const StatusBand({super.key, required this.status, required this.count});

  @override
  Widget build(BuildContext context) {
    return Semantics(
      header: true,
      label: '$status, $count tasks',
      excludeSemantics: true,
      child: Container(
        margin: const EdgeInsets.only(top: 12, bottom: 4),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        decoration: BoxDecoration(color: statusColor(status), borderRadius: BorderRadius.circular(999)),
        child: Row(
          children: [
            Text(status, style: TextStyle(fontFamily: AppFonts.display, fontWeight: FontWeight.w800, color: onStatusColor(status))),
            const SizedBox(width: 8),
            Text('$count', style: TextStyle(color: onStatusColor(status))),
          ],
        ),
      ),
    );
  }
}

/// The four workflow stations on the dark band, with the current one marked.
class WorkflowTrack extends StatelessWidget {
  final String status;
  const WorkflowTrack({super.key, required this.status});

  @override
  Widget build(BuildContext context) {
    final current = taskStatuses.indexOf(workflowStatus(status));
    return Semantics(
      label: 'Workflow, current step ${taskStatuses[current]}',
      excludeSemantics: true,
      child: Row(
        children: [
          for (var i = 0; i < taskStatuses.length; i++)
            Expanded(
              child: Container(
                margin: const EdgeInsets.symmetric(horizontal: 2),
                padding: const EdgeInsets.symmetric(vertical: 9),
                decoration: BoxDecoration(
                  color: i == current ? AppColors.primary : i < current ? AppColors.neutralBg : AppColors.surface,
                  border: i > current ? Border.all(color: AppColors.divider) : null,
                  borderRadius: BorderRadius.circular(9),
                ),
                child: Text(
                  i < current ? '✓ ${taskStatuses[i]}' : taskStatuses[i],
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: i == current ? FontWeight.w800 : FontWeight.w600,
                    color: i == current ? Colors.white : AppColors.textMuted,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
