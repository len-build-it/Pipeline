import 'package:flutter/material.dart';
import '../data/synthetic_data.dart';
import '../models/models.dart';
import '../theme.dart';
import '../widgets/studio.dart';
import 'tasks_screen.dart';

/// For you (PROD-005 revision 5 Phone): the signed-in person's open work along a vertical
/// date band, grouped Late, Today, Next 7 days, Later, and No date. Org-wide counts are not shown.
class OverviewScreen extends StatelessWidget {
  final SyntheticDataRepository repo;
  final VoidCallback onNavigateToTasks;
  final VoidCallback onNavigateToAnnouncements;
  final VoidCallback? onOpenFinance;

  const OverviewScreen({
    super.key,
    required this.repo,
    required this.onNavigateToTasks,
    required this.onNavigateToAnnouncements,
    this.onOpenFinance,
  });

  static const _numbers = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

  String _count(int n, String one, String many) => '${n < _numbers.length ? _numbers[n] : '$n'} ${n == 1 ? one : many}';

  @override
  Widget build(BuildContext context) {
    final today = manilaDay(0);
    final me = repo.currentUser.id;
    final open = repo.getScopedTasks().where((t) => workflowStatus(t.status) != 'Done').toList();
    final mine = open.where((t) => t.assignee == me).toList();
    final reviews = open.where((t) => workflowStatus(t.status) == 'In review' && t.assignee != me && repo.isLeadInScope(t.orgId)).toList();
    final work = {for (final t in [...reviews, ...mine]) t.id: t}.values.toList()
      ..sort((a, b) => (a.dueDate ?? '9999').compareTo(b.dueDate ?? '9999'));
    final late = mine.where((t) => isLate(t, today)).toList();

    final parts = <String>[
      if (late.isNotEmpty) '${_count(late.length, 'thing is', 'things are')} late',
      if (reviews.isNotEmpty) '${_count(reviews.length, 'review is', 'reviews are').toLowerCase()} waiting on you',
    ];
    final joined = parts.join(', and ');
    final headline = parts.isEmpty ? 'Nothing is late.' : '${joined[0].toUpperCase()}${joined.substring(1)}.';

    final groups = <(String, List<TaskItem>, bool)>[
      ('Late', work.where((t) => isLate(t, today)).toList(), true),
      ('Today', work.where((t) => t.dueDate == today).toList(), false),
      ('Next 7 days', work.where((t) => t.dueDate != null && daysBetween(today, t.dueDate!) > 0 && daysBetween(today, t.dueDate!) <= 7).toList(), false),
      ('Later', work.where((t) => t.dueDate != null && daysBetween(today, t.dueDate!) > 7).toList(), false),
      ('No date', work.where((t) => t.dueDate == null).toList(), false),
    ].where((g) => g.$2.isNotEmpty).toList();

    final latestPost = (repo.getScopedAnnouncements().where((a) => a.status == 'published').toList()
          ..sort((a, b) => (b.publishedAt ?? '').compareTo(a.publishedAt ?? '')))
        .firstOrNull;

    return ListView(
      key: const Key('for-you-list'),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        Semantics(
          header: true,
          child: Text(
            headline,
            key: const Key('for-you-headline'),
            style: const TextStyle(fontFamily: AppFonts.display, fontSize: 26, fontWeight: FontWeight.w800, height: 1.15),
          ),
        ),
        const SizedBox(height: 4),
        Text(
          '${_count(mine.length, 'open task is', 'open tasks are')} assigned to you, ${repo.currentUser.displayName}.',
          style: const TextStyle(color: AppColors.textMuted),
        ),
        const SizedBox(height: 16),
        if (work.isEmpty)
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(color: AppColors.surface, borderRadius: BorderRadius.circular(18)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Nothing is assigned to you', style: TextStyle(fontFamily: AppFonts.display, fontWeight: FontWeight.w800, fontSize: 18)),
                const SizedBox(height: 6),
                const Text('Open a project to pick up work, or ask a lead to assign you a task.'),
                const SizedBox(height: 12),
                ElevatedButton(onPressed: onNavigateToTasks, child: const Text('Open projects')),
              ],
            ),
          )
        else
          // The vertical date band: a dark spine with a pin for each group.
          Container(
            decoration: const BoxDecoration(border: Border(left: BorderSide(color: AppColors.ink, width: 14))),
            padding: const EdgeInsets.only(left: 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final (label, tasks, isLateGroup) in groups) ...[
                  Padding(
                    padding: const EdgeInsets.only(top: 12, bottom: 4),
                    child: Semantics(
                      header: true,
                      child: Text(
                        '$label  ${tasks.length}',
                        style: TextStyle(
                          fontFamily: AppFonts.display,
                          fontWeight: FontWeight.w800,
                          fontSize: 16,
                          color: isLateGroup ? AppColors.danger : AppColors.ink,
                        ),
                      ),
                    ),
                  ),
                  for (final t in tasks) _row(context, t, today),
                ],
              ],
            ),
          ),
        if (latestPost != null) ...[
          const SizedBox(height: 20),
          InkWell(
            onTap: onNavigateToAnnouncements,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 12),
              child: Text.rich(
                TextSpan(children: [
                  const TextSpan(text: 'Latest post: ', style: TextStyle(fontWeight: FontWeight.w800)),
                  TextSpan(text: latestPost.title, style: const TextStyle(color: AppColors.primary, fontWeight: FontWeight.w600)),
                ]),
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _row(BuildContext context, TaskItem t, String today) {
    final isReview = workflowStatus(t.status) == 'In review' && t.assignee != repo.currentUser.id;
    return Semantics(
      button: true,
      label: '${t.displayKey}, ${t.title}, ${isReview ? 'review for ${t.assigneeName}' : workflowStatus(t.status)}, ${dueLabel(t, today)}',
      excludeSemantics: true,
      child: InkWell(
        key: Key('for-you-${t.id}'),
        onTap: () => Navigator.push(
          context,
          MaterialPageRoute(builder: (_) => TaskDetailScreen(repo: repo, task: t)),
        ),
        child: Container(
          margin: const EdgeInsets.only(bottom: 8),
          padding: const EdgeInsets.all(12),
          decoration: const BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.only(
              topLeft: Radius.circular(4),
              topRight: Radius.circular(16),
              bottomRight: Radius.circular(16),
              bottomLeft: Radius.circular(16),
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: 8,
                runSpacing: 4,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  KeyTag(t.displayKey),
                  if (t.blocked) const BlockedTag(),
                  Text(
                    dueLabel(t, today),
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: isLate(t, today) ? AppColors.danger : AppColors.neutral,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(t.title, style: const TextStyle(fontFamily: AppFonts.display, fontWeight: FontWeight.w700, fontSize: 15)),
              const SizedBox(height: 2),
              Text(
                isReview ? 'Review for ${t.assigneeName}' : workflowStatus(t.status),
                style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
