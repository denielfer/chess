package library

import (
	"errors"
	"slices"
	"time"

	"chess/internal/model"
)

const maxAssessments = 100

func (s *Service) loadAssessments() {
	var stored []model.Assessment
	if !s.load(&s.assessmentsFile, &stored) {
		return
	}
	for _, a := range stored {
		if validID(a.ID) {
			s.assessments = append(s.assessments, fillAssessment(a))
		}
	}
}

// fillAssessment replaces nil slices, which would reach the frontend as null.
func fillAssessment(a model.Assessment) model.Assessment {
	a.GameIDs = append([]string{}, a.GameIDs...)
	a.Weakest = append([]string{}, a.Weakest...)
	a.Aspects = append([]model.SkillRating{}, a.Aspects...)
	for i := range a.Aspects {
		a.Aspects[i].Examples = append([]model.SkillExample{}, a.Aspects[i].Examples...)
	}
	return a
}

// ListAssessments returns the newest one first.
func (s *Service) ListAssessments() []model.Assessment {
	s.assessmentsMu.Lock()
	defer s.assessmentsMu.Unlock()
	return append([]model.Assessment{}, s.assessments...)
}

// AddAssessment stores a new one. The oldest make room when there are very many.
func (s *Service) AddAssessment(a model.Assessment) (model.Assessment, error) {
	s.assessmentsMu.Lock()
	defer s.assessmentsMu.Unlock()
	a = fillAssessment(a)
	a.ID = s.ids.next()
	a.MadeAt = time.Now().Format(time.RFC3339)
	next := append([]model.Assessment{a}, s.assessments...)
	next = next[:min(len(next), maxAssessments)]
	if err := s.save(&s.assessmentsFile, next); err != nil {
		return a, err
	}
	s.assessments = next
	return a, nil
}

// DeleteAssessment removes one for good; the games and their reviews stay.
func (s *Service) DeleteAssessment(id string) error {
	s.assessmentsMu.Lock()
	defer s.assessmentsMu.Unlock()
	i := slices.IndexFunc(s.assessments, func(a model.Assessment) bool { return a.ID == id })
	if i < 0 {
		return errors.New("this assessment no longer exists")
	}
	next := slices.Delete(slices.Clone(s.assessments), i, i+1)
	if err := s.save(&s.assessmentsFile, next); err != nil {
		return err
	}
	s.assessments = next
	return nil
}
